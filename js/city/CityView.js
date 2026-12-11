/**
 * CityView — the Career city (one district) drawn in a canvas: illustrated building sprites in their
 * current state, footbridges, live lighting, city decorations, labels, pan / pinch / tap.
 * The animation loop only runs while the view is started (Career screen visible).
 */
import { BuildingView, halo } from './BuildingView.js';
import { space } from './space.js';
import { metroSky } from './metroSky.js';
import { medievalSky, medievalNightSky } from './medievalSky.js';
import { carsAt } from './traffic.js';
import { labelAnchor, ruinBox, fitBox, RUIN_PORTRAIT_PAD } from './cityLayout.js';
const LIT = 5;
export class CityView {
    constructor(cv, base, buildings, links, theme = 'space') {
        this.cv = cv;
        this.base = base;
        this.buildings = buildings;
        this.links = links;
        this.theme = theme;
        this.items = [];
        this.state = {};
        this.AX = [0, 0];
        this.AY = [0, 0];
        this.AZ = [0, 0];
        this.S = 0.3;
        this.O = [0, 0];
        this.anim = null;
        this.bg = null;
        this.raf = 0;
        this.last = 0;
        this.pills = [];
        this.ready = false;
        this.decor = { garlands: false, shuttles: false, drones: false, aurora: false };
        /** La Métropole: avenues and crossroads driven by the cars (decor.traffic) */
        this.streets = null;
        /** Aubefort: 0 day … 1 night (dusk in between); the sprites with night art light up, the others darken */
        this.night = 0;
        /** Aubefort: when set, `night` moves towards it at `nightSpeed` per second (dusk / dawn); null = no change */
        this.nightTarget = null;
        this.nightSpeed = 1 / 1.2;
        this.bgNight = null;
        /** Aubefort: height of the ground under the townsfolk (the humped bridge); none elsewhere */
        this.ground = null;
        /** width padding of the ruins framing in portrait (> 1 lets the bare ground tips overflow); Aubefort, wider with its river, keeps it all in view */
        this.ruinPortraitPad = RUIN_PORTRAIT_PAD;
        /** floating names (off for the preview of a locked city and the offline capture) */
        this.showLabels = true;
        this.onSelect = null;
        this.ctx = cv.getContext('2d');
        this.bindGestures();
    }
    /** loads the sprite descriptions and the current state of every building; throws when offline without cache */
    async init(states) {
        const arts = [...this.buildings.map((b) => b.art), ...this.links.map((l) => l.art)];
        const metas = await Promise.all(arts.map(async (a) => {
            const r = await fetch(`${this.base}/${a}/meta.json`);
            if (!r.ok)
                throw new Error(`city meta ${a}`);
            return [a, (await r.json())];
        }));
        const M = Object.fromEntries(metas);
        const m0 = M[this.buildings[0].art];
        this.AX = m0.axes.x;
        this.AY = m0.axes.y;
        this.AZ = m0.axes.z;
        this.items = [
            ...this.buildings.map((b) => ({ key: b.id, view: new BuildingView(`${this.base}/${b.art}`, M[b.art]), at: b.at, depth: b.at[0] + b.size[0] / 2 + b.at[1] + b.size[1] / 2, b })),
            ...this.links.map((l) => ({ key: l.art, view: new BuildingView(`${this.base}/${l.art}`, M[l.art]), at: [0, 0], depth: l.center[0] + l.center[1], link: l })),
        ].sort((a, b) => a.depth - b.depth);
        this.state = { ...states };
        this.resize();
        this.fit(false);
        await Promise.all(this.items.map((it) => it.view.load(it.b ? this.state[it.key] ?? 0 : this.linkState(it.link), true)));
        this.ready = true;
    }
    get loaded() { return this.ready; }
    /** new states (after a run): changed buildings play their construction animation */
    setStates(states, animate) {
        const t = performance.now() / 1000;
        const linksBefore = Object.fromEntries(this.links.map((l) => [l.art, this.linkState(l)]));
        for (const it of this.items) {
            if (!it.b)
                continue;
            const from = this.state[it.key] ?? 0, to = states[it.key] ?? 0;
            if (from !== to && animate) {
                void it.view.load(to, true).then(() => it.view.build(from, to, performance.now() / 1000));
            }
        }
        this.state = { ...states };
        for (const it of this.items) {
            if (!it.link)
                continue;
            const s = this.linkState(it.link);
            if (s !== linksBefore[it.link.art] && animate)
                it.view.build(linksBefore[it.link.art], s, t, false, this.linkLit(it.link));
        }
    }
    select(id, focus = false) {
        if (focus)
            this.focus(id);
    }
    start() {
        if (this.raf)
            return;
        this.resize();
        this.last = performance.now();
        const loop = (now) => { this.frame(now); this.raf = requestAnimationFrame(loop); };
        this.raf = requestAnimationFrame(loop);
    }
    stop() { if (this.raf)
        cancelAnimationFrame(this.raf); this.raf = 0; }
    zoomBy(f) { this.zoomAt(f, this.cv.width / 2, this.cv.height / 2); }
    resize() {
        const dpr = Math.min(2, devicePixelRatio || 1);
        const r = this.cv.getBoundingClientRect();
        const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (w === this.cv.width && h === this.cv.height)
            return;
        this.cv.width = w;
        this.cv.height = h;
        this.bg = null;
        if (this.items.length)
            this.fit(false);
    }
    /* ---------------------------------------------------------------- geometry */
    linkState(l) { return (this.state[l.ends[0]] ?? 0) >= 1 && (this.state[l.ends[1]] ?? 0) >= 1 ? 1 : 0; }
    linkLit(l) { return (this.state[l.ends[0]] ?? 0) >= LIT && (this.state[l.ends[1]] ?? 0) >= LIT; }
    proj(x, y, z = 0) { return [x * this.AX[0] + y * this.AY[0] + z * this.AZ[0], x * this.AX[1] + y * this.AY[1] + z * this.AZ[1]]; }
    screen(x, y, z = 0) { const p = this.proj(x, y, z); return [this.O[0] + p[0] * this.S, this.O[1] + p[1] * this.S]; }
    rect(it) {
        const m = it.view.meta, p = this.proj(it.at[0], it.at[1]);
        return [p[0] - m.origin[0], p[1] - m.origin[1], m.w, m.h];
    }
    fit(animate, only) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const it of only ? this.items.filter((i) => i.key === only) : this.items) {
            const [x, y, w, h] = this.rect(it);
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x + w);
            y1 = Math.max(y1, y + h);
        }
        if (!isFinite(x0) || this.cv.width < 2)
            return;
        const pad = only ? 0.84 : 0.96;
        // La Métropole in ruins: frame the ruins themselves rather than the future towers
        const ruins = only ? null : ruinBox(this.buildings, this.links, this.state, { x: this.AX, y: this.AY, z: this.AZ });
        const { s, o } = ruins
            ? fitBox(ruins, this.cv.width, this.cv.height, pad, this.cv.height > this.cv.width ? this.ruinPortraitPad : pad)
            : fitBox([x0, y0, x1, y1], this.cv.width, this.cv.height, pad);
        if (!animate) {
            this.S = s;
            this.O = o;
            this.anim = null;
            return;
        }
        this.anim = { s0: this.S, o0: [...this.O], s1: s, o1: o, t0: performance.now() / 1000 };
    }
    focus(id) { this.fit(true, id); }
    zoomAt(f, sx, sy) {
        const s = Math.max(0.05, Math.min(2.2, this.S * f));
        const k = s / this.S;
        this.O = [sx - (sx - this.O[0]) * k, sy - (sy - this.O[1]) * k];
        this.S = s;
        this.anim = null;
    }
    /* ------------------------------------------------------------------ frame */
    frame(now) {
        const c = this.ctx, cv = this.cv;
        const dt = Math.min(0.05, (now - this.last) / 1000);
        this.last = now;
        const dpr = Math.min(2, devicePixelRatio || 1);
        if (Math.abs(Math.round(cv.clientWidth * dpr) - cv.width) > 1 || Math.abs(Math.round(cv.clientHeight * dpr) - cv.height) > 1)
            this.resize();
        if (cv.width < 2 || cv.height < 2 || !this.ready)
            return;
        const t = now / 1000;
        if (this.nightTarget !== null && this.night !== this.nightTarget) {
            const v = this.nightTarget, d = dt * this.nightSpeed;
            this.night = v > this.night ? Math.min(v, this.night + d) : Math.max(v, this.night - d);
        }
        if (this.anim) {
            const a = this.anim, p = Math.min(1, (t - a.t0) / 0.7), e = 1 - Math.pow(1 - p, 3);
            this.S = a.s0 + (a.s1 - a.s0) * e;
            this.O = [a.o0[0] + (a.o1[0] - a.o0[0]) * e, a.o0[1] + (a.o1[1] - a.o0[1]) * e];
            if (p >= 1)
                this.anim = null;
        }
        if (!this.bg)
            this.bg = this.theme === 'metro' ? metroSky(cv.width, cv.height, 777) : this.theme === 'medieval' ? medievalSky(cv.width, cv.height, 777) : space(cv.width, cv.height, 777);
        c.drawImage(this.bg, 0, 0);
        if (this.theme === 'medieval' && this.night > 0) {
            if (!this.bgNight || this.bgNight.width !== cv.width || this.bgNight.height !== cv.height)
                this.bgNight = medievalNightSky(cv.width, cv.height, 777);
            c.save();
            c.globalAlpha = Math.min(1, this.night);
            c.drawImage(this.bgNight, 0, 0);
            c.restore();
        }
        if (this.decor.aurora)
            this.aurora(t);
        const cars = (this.decor.traffic || this.decor.walkers) && this.streets ? this.carsByLink(this.decor.walkers ? t * 0.32 : t) : null;
        // Aubefort by day: the windows and lanterns are not lit (their glow is for the night)
        const dayLit = this.theme === 'medieval' ? false : undefined;
        for (const it of this.items) {
            const [x, y, w, h] = this.rect(it);
            const sx = this.O[0] + x * this.S, sy = this.O[1] + y * this.S, sw = w * this.S, sh = h * this.S;
            if (sx > cv.width || sy > cv.height || sx + sw < 0 || sy + sh < 0)
                continue;
            if (this.theme === 'medieval')
                it.view.night = this.night;
            if (it.b)
                it.view.draw(c, this.state[it.key] ?? 0, sx, sy, sw, sh, t, dt, dayLit);
            else {
                it.view.draw(c, this.linkState(it.link), sx, sy, sw, sh, t, dt, dayLit ?? this.linkLit(it.link));
                if (this.decor.garlands && this.linkState(it.link))
                    this.garland(it.link, t);
                if (cars) {
                    if (this.decor.walkers)
                        this.walkers(cars.get(it.link.art), t);
                    else
                        this.traffic(cars.get(it.link.art));
                }
            }
        }
        if (this.decor.drones)
            this.drones(t);
        if (this.decor.shuttles)
            this.shuttles(t);
        if (this.showLabels)
            this.labels(t);
        else
            this.pills.length = 0;
    }
    bCenter(id, z = 0) {
        const b = this.buildings.find((x) => x.id === id);
        return this.screen(b.at[0] + b.size[0] / 2, b.at[1] + b.size[1] / 2, z);
    }
    /** lights running along a built footbridge */
    garland(l, t) {
        const a = this.buildings.find((b) => b.id === l.ends[0]), b = this.buildings.find((x) => x.id === l.ends[1]);
        const dx = (b.at[0] + b.size[0] / 2) - (a.at[0] + a.size[0] / 2), dy = (b.at[1] + b.size[1] / 2) - (a.at[1] + a.size[1] / 2);
        const horizontal = Math.abs(dx) > Math.abs(dy);
        const c = this.ctx, k = Math.max(0.4, this.S * 2);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (const side of [-0.62, 0.62])
            for (let i = 0; i <= 8; i++) {
                const f = i / 8 - 0.5;
                const wx = l.center[0] + (horizontal ? f * 3.2 : side), wy = l.center[1] + (horizontal ? side : f * 3.2);
                const [x, y] = this.screen(wx, wy, 0.62);
                const hue = (i * 40 + t * 120) % 360;
                halo(c, x, y, 7 * k, hsl(hue), 0.55 + 0.35 * Math.sin(t * 4 + i));
            }
        c.restore();
    }
    /** cars of this frame, grouped by the avenue / crossroads they are on (drawn with it, for the depth) */
    carsByLink(t) {
        const state = new Map(this.links.map((l) => [l.art, this.linkState(l)]));
        const m = new Map();
        for (const car of carsAt(this.streets, (art) => (state.get(art) ?? 0) >= 1, t)) {
            const list = m.get(car.link);
            if (list)
                list.push(car);
            else
                m.set(car.link, [car]);
        }
        return m;
    }
    /** cars on a rebuilt avenue: white headlights ahead, red tail lights behind */
    traffic(cars) {
        if (!cars)
            return;
        const c = this.ctx, k = Math.max(0.4, this.S * 2.2);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (const car of cars) {
            const head = this.screen(car.x + car.ux * 0.32, car.y + car.uy * 0.32, 0.12), tail = this.screen(car.x - car.ux * 0.32, car.y - car.uy * 0.32, 0.12);
            halo(c, head[0], head[1], 9 * k, '#fff4d8', 0.7 * car.alpha);
            halo(c, tail[0], tail[1], 6 * k, '#ff3b30', 0.65 * car.alpha);
        }
        c.restore();
    }
    /** Aubefort: townsfolk walking the streets (and now and then a hand cart), drawn with their street for the depth */
    walkers(folk, t) {
        if (!folk)
            return;
        // a person is about half a city unit tall; zoomed out, never smaller than a readable size on screen
        const dpr = Math.min(2, devicePixelRatio || 1);
        const c = this.ctx, k = Math.max(0.62 * dpr, Math.hypot(this.AZ[0], this.AZ[1]) * this.S * 0.05);
        const TUNIC = ['#b23a2c', '#3a62b0', '#c89a3a', '#4f8a44', '#9a5a8a', '#d08a3a', '#e8dcc0'];
        for (const p of folk) {
            let h = 0;
            for (let i = 0; i < p.id.length; i++)
                h = (h * 31 + p.id.charCodeAt(i)) >>> 0;
            const gz = this.ground ? this.ground(p.x, p.y) : 0.02;
            const [x, y] = this.screen(p.x, p.y, gz);
            c.save();
            c.globalAlpha = p.alpha;
            if (h % 7 === 0) { // a hand cart with its sacks
                const [bx, by] = this.screen(p.x - p.ux * 0.25, p.y - p.uy * 0.25, gz);
                c.fillStyle = '#5a3a20';
                c.strokeStyle = 'rgba(30,20,12,0.8)';
                c.lineWidth = Math.max(1, 0.6 * k);
                c.beginPath();
                c.ellipse((x + bx) / 2, (y + by) / 2 - 4 * k, 6 * k, 3.2 * k, 0, 0, Math.PI * 2);
                c.fill();
                c.stroke();
                c.fillStyle = '#d8c08a';
                c.beginPath();
                c.ellipse((x + bx) / 2, (y + by) / 2 - 6.5 * k, 4 * k, 2.4 * k, 0, 0, Math.PI * 2);
                c.fill();
                c.fillStyle = '#2a1c12';
                c.beginPath();
                c.arc((x + bx) / 2 + 2 * k, (y + by) / 2 - 2 * k, 2 * k, 0, Math.PI * 2);
                c.fill();
            }
            const bob = Math.abs(Math.sin(t * 9 + h)) * 0.8 * k;
            c.fillStyle = 'rgba(20,16,10,0.28)';
            c.beginPath();
            c.ellipse(x, y, 2.6 * k, 1.1 * k, 0, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = TUNIC[h % TUNIC.length];
            c.strokeStyle = 'rgba(28,20,14,0.85)';
            c.lineWidth = Math.max(1, 0.55 * k);
            c.beginPath();
            c.moveTo(x - 2.3 * k, y - 0.3 * k);
            c.lineTo(x + 2.3 * k, y - 0.3 * k);
            c.lineTo(x + 1.4 * k, y - 7 * k - bob);
            c.lineTo(x - 1.4 * k, y - 7 * k - bob);
            c.closePath();
            c.stroke();
            c.fill();
            c.fillStyle = (h >> 3) % 3 === 0 ? '#c99a74' : '#e4b994';
            c.beginPath();
            c.arc(x, y - 8.6 * k - bob, 1.7 * k, 0, Math.PI * 2);
            c.stroke();
            c.fill();
            if ((h >> 5) % 3 === 0) {
                c.fillStyle = '#e8dcc0';
                c.beginPath();
                c.arc(x, y - 9.4 * k - bob, 1.75 * k, Math.PI, 0);
                c.fill();
            } // a coif
            if (this.night > 0) { // under the moon: the figure darkens, one in two carries a lantern
                c.globalAlpha = p.alpha * 0.55 * Math.min(1, this.night);
                c.fillStyle = 'rgb(9,13,34)';
                c.beginPath();
                c.ellipse(x, y - 5 * k, 2.6 * k, 5.6 * k, 0, 0, Math.PI * 2);
                c.fill();
                if (h % 2 === 0) {
                    c.globalAlpha = p.alpha;
                    c.globalCompositeOperation = 'lighter';
                    const fl = 0.85 + 0.15 * Math.sin(t * 11 + h);
                    halo(c, x + 2.4 * k, y - 4.5 * k, 7 * k * fl, '#ffb45a', 0.75 * Math.min(1, this.night));
                    halo(c, x + 2.4 * k, y - 4.5 * k, 1.6 * k, '#fff0c8', 0.9 * Math.min(1, this.night));
                }
            }
            c.restore();
        }
    }
    /** small shuttles commuting between the modules that have a deck */
    shuttles(t) {
        const built = this.buildings.filter((b) => (this.state[b.id] ?? 0) >= 1);
        if (built.length < 2)
            return;
        const c = this.ctx, k = Math.max(0.5, this.S * 2.4);
        for (let n = 0; n < 2; n++) {
            const period = 9 + n * 3, ph = ((t + n * 4.5) % period) / period;
            const i = Math.floor((t + n * 4.5) / period) % built.length;
            const A = built[(i + n) % built.length], B = built[(i + n + 1) % built.length];
            const pa = this.bCenter(A.id, 6.5), pb = this.bCenter(B.id, 6.5);
            const e = ph < 0.5 ? 2 * ph * ph : 1 - Math.pow(-2 * ph + 2, 2) / 2;
            const x = pa[0] + (pb[0] - pa[0]) * e, y = pa[1] + (pb[1] - pa[1]) * e - Math.sin(e * Math.PI) * 60 * k;
            const dir = Math.sign(pb[0] - pa[0]) || 1;
            c.save();
            c.globalCompositeOperation = 'lighter';
            halo(c, x - dir * 10 * k, y, 16 * k, '#5fe8ff', 0.6);
            c.globalCompositeOperation = 'source-over';
            c.translate(x, y);
            c.scale(dir, 1);
            c.fillStyle = '#e9ecf5';
            c.strokeStyle = '#141a3a';
            c.lineWidth = Math.max(1, k);
            c.beginPath();
            c.moveTo(9 * k, 0);
            c.lineTo(-6 * k, -3.5 * k);
            c.lineTo(-7 * k, 3 * k);
            c.closePath();
            c.fill();
            c.stroke();
            c.fillStyle = '#ff8a2a';
            c.fillRect(-2 * k, -1 * k, 4 * k, 1.6 * k);
            c.restore();
        }
    }
    drones(t) {
        const c = this.ctx, k = Math.max(0.5, this.S * 2.4);
        const xs = this.buildings.map((b) => b.at[0] + b.size[0] / 2), ys = this.buildings.map((b) => b.at[1] + b.size[1] / 2);
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let d = 0; d < 5; d++) {
            const a = t * (0.18 + d * 0.03) + d * 1.3;
            const [x, y] = this.screen(cx + Math.cos(a) * (9 + d), cy + Math.sin(a) * (9 + d), 8 + Math.sin(t + d) * 0.6);
            halo(c, x, y, 10 * k, d % 2 ? '#ffb020' : '#7dffb0', 0.75);
            if ((t * 1.5 + d) % 1 < 0.25)
                halo(c, x, y, 3 * k, '#ffffff', 0.9);
        }
        c.restore();
    }
    aurora(t) {
        const c = this.ctx, w = this.cv.width, h = this.cv.height;
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 3; b++) {
            const g = c.createLinearGradient(0, 0, 0, h * 0.5);
            const col = ['80,255,190', '120,140,255', '255,120,220'][b];
            g.addColorStop(0, `rgba(${col},0)`);
            g.addColorStop(0.5, `rgba(${col},0.13)`);
            g.addColorStop(1, `rgba(${col},0)`);
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(0, h * 0.05);
            for (let x = 0; x <= w; x += w / 24)
                c.lineTo(x, h * (0.12 + b * 0.05) + Math.sin(x / w * 6 + t * (0.4 + b * 0.15) + b) * h * 0.05);
            for (let x = w; x >= 0; x -= w / 24)
                c.lineTo(x, h * (0.3 + b * 0.05) + Math.sin(x / w * 5 + t * (0.3 + b * 0.1) + b * 2) * h * 0.06);
            c.closePath();
            c.fill();
        }
        c.restore();
    }
    /** floating name pills (same look for every building) */
    labels(t) {
        const c = this.ctx, dpr = Math.min(2, devicePixelRatio || 1);
        this.pills.length = 0;
        for (const b of this.buildings) {
            // v0.17: no highlight on the tapped building (the gold pill was removed); every label looks the same
            const [ax, ay, az] = labelAnchor(b, this.state[b.id] ?? 0);
            const [x, y] = this.screen(ax, ay, az + 0.6);
            const fs = Math.round(11.5 * dpr);
            c.font = `700 ${fs}px system-ui, sans-serif`;
            const label = b.name, sub = `${(this.state[b.id] ?? 0) + 1}/7`;
            const w = c.measureText(label).width + c.measureText(sub).width + fs * 2.2;
            const h = fs * 2.0, px = x - w / 2, py = y - h;
            this.pills.push({ key: b.id, x: px, y: py, w, h });
            c.save();
            c.globalAlpha = 0.84;
            c.fillStyle = 'rgba(20,16,52,0.84)';
            c.strokeStyle = 'rgba(170,150,255,0.45)';
            c.lineWidth = dpr;
            rr(c, px, py, w, h, h / 2);
            c.fill();
            c.stroke();
            c.fillStyle = '#f3f1ff';
            c.textBaseline = 'middle';
            c.fillText(label, px + fs * 0.8, py + h / 2);
            c.fillStyle = '#ffc24a';
            c.fillText(sub, px + w - fs * 0.8 - c.measureText(sub).width, py + h / 2);
            c.restore();
        }
    }
    /* ---------------------------------------------------------------- picking */
    pick(sx, sy) {
        for (let i = this.pills.length - 1; i >= 0; i--) {
            const p = this.pills[i];
            if (sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h)
                return p.key;
        }
        const vx = (sx - this.O[0]) / this.S, vy = (sy - this.O[1]) / this.S;
        const { AX, AY, AZ } = this;
        const det = AX[0] * AY[1] - AX[1] * AY[0];
        let best = null;
        for (const b of this.buildings) {
            for (let z = 0; z <= b.height; z += 0.25) {
                const px = vx - z * AZ[0], py = vy - z * AZ[1];
                const wx = (px * AY[1] - py * AY[0]) / det, wy = (AX[0] * py - AX[1] * px) / det;
                const lx = wx - b.at[0], ly = wy - b.at[1], inset = z > 2 ? 1.5 : 0;
                if (lx >= inset && ly >= inset && lx <= b.size[0] - inset && ly <= b.size[1] - inset) {
                    const d = b.at[0] + b.at[1] + lx + ly;
                    if (!best || d > best.d)
                        best = { key: b.id, d };
                    break;
                }
            }
        }
        return best?.key ?? null;
    }
    bindGestures() {
        const cv = this.cv;
        const pts = new Map();
        let moved = 0, pinch0 = 0;
        const dpr = () => Math.min(2, devicePixelRatio || 1);
        const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * dpr(), (e.clientY - r.top) * dpr()]; };
        cv.addEventListener('pointerdown', (e) => {
            try {
                cv.setPointerCapture(e.pointerId);
            }
            catch { /* synthetic events */ }
            pts.set(e.pointerId, pos(e));
            moved = 0;
            if (pts.size === 2) {
                const [a, b] = [...pts.values()];
                pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
            }
        });
        cv.addEventListener('pointermove', (e) => {
            const p0 = pts.get(e.pointerId);
            if (!p0)
                return;
            const p = pos(e);
            if (pts.size === 1) {
                this.O = [this.O[0] + p[0] - p0[0], this.O[1] + p[1] - p0[1]];
                this.anim = null;
                moved += Math.hypot(p[0] - p0[0], p[1] - p0[1]);
            }
            else if (pts.size === 2) {
                pts.set(e.pointerId, p);
                const [a, b] = [...pts.values()];
                const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
                if (pinch0 > 0)
                    this.zoomAt(d / pinch0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
                pinch0 = d;
                moved += 99;
                return;
            }
            pts.set(e.pointerId, p);
        });
        cv.addEventListener('pointerup', (e) => {
            const p = pts.get(e.pointerId);
            pts.delete(e.pointerId);
            if (!p || moved > 8 * dpr() || pts.size)
                return;
            const k = this.pick(p[0], p[1]);
            if (k)
                this.onSelect?.(k);
        });
        cv.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
        cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); this.zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); }, { passive: false });
    }
}
/**
 * A single building in a small canvas (level result: the construction animation of this run).
 */
export class BuildingStage {
    constructor(cv, base, theme = 'space') {
        this.cv = cv;
        this.base = base;
        this.theme = theme;
        this.raf = 0;
        this.view = null;
        this.state = 0;
        this.bg = null;
        this.bgNight = null;
        /** Aubefort: 0 day, 1 night (night art and moonlit sky); the windows are only lit at night */
        this.night = 0;
    }
    async play(art, from, to, delay = 0.9) {
        const r = await fetch(`${this.base}/${art}/meta.json`);
        if (!r.ok)
            throw new Error('city meta');
        const meta = (await r.json());
        this.view = new BuildingView(`${this.base}/${art}`, meta);
        await Promise.all([this.view.load(from, true), this.view.load(to, true)]);
        this.state = from;
        const t0 = performance.now() / 1000;
        let started = from === to;
        let last = performance.now();
        const c = this.cv.getContext('2d');
        const loop = (now) => {
            const dpr = Math.min(2, devicePixelRatio || 1);
            const rc = this.cv.getBoundingClientRect();
            const W = Math.round(rc.width * dpr), H = Math.round(rc.height * dpr);
            if (W > 1 && H > 1 && (this.cv.width !== W || this.cv.height !== H)) {
                this.cv.width = W;
                this.cv.height = H;
                this.bg = null;
            }
            const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (this.cv.width > 1 && this.view) {
                // Aubefort by day: no window glow (it is for the night, drawn by the night art)
                const med = this.theme === 'medieval';
                if (med)
                    this.view.night = this.night;
                if (!started && t - t0 > delay) {
                    started = true;
                    if (med)
                        this.view.build(from, to, t, false, false);
                    else
                        this.view.build(from, to, t);
                    this.state = to;
                }
                if (!this.bg)
                    this.bg = this.theme === 'metro' ? metroSky(this.cv.width, this.cv.height, 99) : this.theme === 'medieval' ? medievalSky(this.cv.width, this.cv.height, 99) : space(this.cv.width, this.cv.height, 99);
                c.drawImage(this.bg, 0, 0);
                if (med && this.night > 0) {
                    if (!this.bgNight || this.bgNight.width !== this.cv.width || this.bgNight.height !== this.cv.height)
                        this.bgNight = medievalNightSky(this.cv.width, this.cv.height, 99);
                    c.save();
                    c.globalAlpha = Math.min(1, this.night);
                    c.drawImage(this.bgNight, 0, 0);
                    c.restore();
                }
                const m = this.view.meta;
                const k = Math.min(this.cv.width / m.w, this.cv.height / m.h) * 0.98;
                const w = Math.round(m.w * k), h = Math.round(m.h * k);
                this.view.draw(c, this.state, Math.round((this.cv.width - w) / 2), Math.round((this.cv.height - h) / 2), w, h, t, dt, med ? false : undefined);
            }
            this.raf = requestAnimationFrame(loop);
        };
        this.stop();
        this.raf = requestAnimationFrame(loop);
    }
    stop() { if (this.raf)
        cancelAnimationFrame(this.raf); this.raf = 0; }
}
function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}
const hsl = (h) => {
    // hex for halo(): convert a hue to a saturated colour
    const f = (n) => { const k = (n + h / 30) % 12; const v = 0.62 - 0.38 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
};
