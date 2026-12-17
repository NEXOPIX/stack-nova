import { CITY_CHEST, cityOf } from '../modes/construction/cities.js';
import { DUPLICATE_COINS, ITEM_BY_ID, RARITY_LABEL, TYPE_LABEL } from '../meta/catalog.js';
import { ICON, chestSvg, escapeHtml as esc, ic } from './art.js';
/**
 * City-completion chest (« Coffre de la ville »).
 *
 * - Shown when a city reaches 36/36 stars, right after the result screen, on entering the Career screen
 *   (once per session) and from the « Coffre de la ville » button, until it is collected.
 * - 4 taps, each with its own reaction: rebound + sparks (sprite 02), tremble (03), strong shake + golden
 *   halo with the lid lifting (04), then the opening (sprites 05 → 10) with flash, rays and particles.
 * - The real rewards (coins, diamonds, the drawn cosmetic with its real art) rise one by one, then
 *   « Récupérer ». NOTHING is paid before « Récupérer »: closing the window keeps the chest for later,
 *   and the ledger key `construction:chest:<world>` makes the payment happen once, ever.
 * - Sprites: static/city/chest/chest-01..10.webp (lossless), cached on demand. Offline without them,
 *   the built-in chest drawing is used and the opening still works.
 */
const FRAMES = Array.from({ length: 10 }, (_, i) => `city/chest/chest-${String(i + 1).padStart(2, '0')}.webp`);
/** sprite shown after each tap (index into FRAMES) */
const TAP_FRAME = [1, 2, 3];
/** opening sequence after the 4th tap: [frame index, duration ms] */
const OPENING = [[4, 110], [5, 150], [6, 260], [7, 300], [8, 320], [9, 0]];
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
export class CityChestUi {
    constructor(meta, ui, hooks) {
        this.meta = meta;
        this.ui = ui;
        this.hooks = hooks;
        this.world = '';
        this.taps = 0;
        this.busy = false;
        this.revealed = false;
        /** chest windows already shown automatically this session (per city) */
        this.autoShown = new Set();
        this.images = null;
        this.imagesOk = null;
        this.sparks = [];
        this.raf = 0;
        this.timers = [];
        this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        $('citychest').addEventListener('click', (e) => this.onClick(e));
        $('citychest').addEventListener('keydown', (e) => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('cc-chest')) {
                e.preventDefault();
                this.tap();
            }
        });
    }
    /** the chest is waiting for the player in this city */
    available(world) {
        return this.meta.construction.chestState(world) === 'ready';
    }
    /** open automatically at most once per session and per city (result screen / Career entry) */
    autoOpen(world, delayMs = 0, still = () => true) {
        if (!this.available(world) || this.autoShown.has(world))
            return;
        const go = () => { if (!this.autoShown.has(world) && this.available(world) && !this.ui.topModal && still())
            this.open(world); };
        if (delayMs > 0)
            this.later(go, delayMs);
        else
            go();
    }
    open(world) {
        const offer = this.meta.cityChestOffer(world);
        if (!offer)
            return;
        this.autoShown.add(world);
        this.stop();
        if (this.world !== world) {
            this.revealed = false;
            this.taps = 0;
        }
        this.world = world;
        this.busy = false;
        if (!this.revealed)
            this.taps = 0;
        this.render(offer.item);
        this.ui.open('citychest');
        this.loadImages().then((ok) => this.paintStage(ok));
    }
    /* ---------------------------------------------------------------- rendering */
    render(item) {
        const city = cityOf(this.world);
        const it = item ? ITEM_BY_ID.get(item) : undefined;
        const comp = item ? 0 : DUPLICATE_COINS[CITY_CHEST.rarity];
        const cards = [
            `<li class="cc-rw cc-rw-coin"><span class="cc-rw-ic">${ICON.coin}</span><b class="num">+${fmt(CITY_CHEST.coins + comp)}</b><span>pièces${comp ? ` (dont ${fmt(comp)} : tous les objets sont déjà à toi)` : ''}</span></li>`,
            `<li class="cc-rw cc-rw-gem"><span class="cc-rw-ic">${ICON.gem}</span><b class="num">+${CITY_CHEST.crystals}</b><span>diamants</span></li>`,
            it ? `<li class="cc-rw cc-rw-item r-${it.rarity}"><span class="cc-rw-art">${this.hooks.preview(it)}</span><b>${esc(it.name)}</b><span>${esc(TYPE_LABEL[it.type])} · ${RARITY_LABEL[it.rarity]}</span></li>` : '',
        ].filter(Boolean);
        $('cc-body').innerHTML = `
      <button class="btn--round btn--close modal-x" data-close aria-label="Fermer (le coffre reste disponible)"><svg><use href="#i-close"/></svg></button>
      <p class="cc-kicker">${ic('crown', 'gold')} Carrière · ${esc(city?.name ?? '')}</p>
      <h2 id="cc-title">Ville terminée !</h2>
      <p class="cc-msg">Félicitations ! Tu as entièrement reconstruit cette ville. Voici ta récompense !</p>
      <div class="cc-stage" data-step="${this.revealed ? 4 : this.taps}">
        <div class="cc-rays" aria-hidden="true"></div>
        <div class="cc-halo" aria-hidden="true"></div>
        <button type="button" class="cc-chest" aria-label="Coffre de la ville : tapote pour l’ouvrir"><span class="cc-loading">Chargement du coffre…</span></button>
        <canvas class="cc-fx" aria-hidden="true"></canvas>
        <div class="cc-flash" aria-hidden="true"></div>
      </div>
      <p class="cc-hint"${this.revealed ? ' hidden' : ''}><span>Tapote le coffre pour l’ouvrir !</span><span class="cc-pips" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i < this.taps ? 'on' : ''}"></i>`).join('')}</span></p>
      <ul class="cc-rewards${this.revealed ? ' show' : ''}" aria-live="polite">${cards.join('')}</ul>
      <button class="btn btn--lg btn--special cc-claim" data-act="claim"${this.revealed ? '' : ' hidden'}>Récupérer</button>`;
        // the close button must work for this freshly rendered content too
        $('cc-body').querySelector('[data-close]').addEventListener('click', (e) => { e.stopPropagation(); this.close(); });
    }
    loadImages() {
        if (this.imagesOk)
            return this.imagesOk;
        this.images = FRAMES.map((src) => Object.assign(new Image(), { src, alt: '', decoding: 'async', draggable: false }));
        this.imagesOk = Promise.all(this.images.map((im) => im.decode())).then(() => true, () => { this.imagesOk = null; return false; });
        return this.imagesOk;
    }
    /** put the sprites (or the offline drawing) into the stage */
    paintStage(ok) {
        const btn = document.querySelector('#cc-body .cc-chest');
        if (!btn)
            return;
        if (ok && this.images) {
            btn.replaceChildren(...this.images.map((im, i) => { im.className = 'cc-sprite'; im.dataset.f = String(i); return im; }));
        }
        else {
            btn.innerHTML = `<span class="cc-fallback">${chestSvg(false)}</span><span class="cc-fallback is-open">${chestSvg(true)}</span>`;
            btn.classList.add('is-fallback');
        }
        this.showFrame(this.revealed ? 9 : this.taps === 0 ? 0 : TAP_FRAME[this.taps - 1]);
        const cv = document.querySelector('#cc-body .cc-fx');
        if (cv) {
            const r = cv.getBoundingClientRect();
            const k = Math.min(2, window.devicePixelRatio || 1);
            cv.width = Math.round(r.width * k);
            cv.height = Math.round(r.height * k);
        }
    }
    showFrame(i) {
        const btn = document.querySelector('#cc-body .cc-chest');
        if (!btn)
            return;
        btn.dataset.frame = String(i);
        btn.querySelectorAll('.cc-sprite').forEach((im) => im.classList.toggle('on', Number(im.dataset.f) === i));
        btn.querySelectorAll('.cc-fallback').forEach((el) => el.classList.toggle('on', el.classList.contains('is-open') === i >= 4));
    }
    /* ---------------------------------------------------------------- interaction */
    onClick(e) {
        const t = e.target;
        if (t.closest('.cc-chest')) {
            this.tap();
            return;
        }
        if (t.closest('[data-act="claim"]'))
            this.claim();
    }
    tap() {
        if (this.busy || this.revealed || this.taps >= 4)
            return;
        this.taps++;
        const stage = document.querySelector('#cc-body .cc-stage');
        if (!stage)
            return;
        stage.dataset.step = String(this.taps);
        document.querySelectorAll('#cc-body .cc-pips i').forEach((p, i) => p.classList.toggle('on', i < this.taps));
        const react = (cls, ms) => {
            stage.classList.remove('r-bounce', 'r-tremble', 'r-shake');
            void stage.offsetWidth;
            if (!this.reduced)
                stage.classList.add(cls);
            this.busy = true;
            this.later(() => { stage.classList.remove(cls); this.busy = false; }, this.reduced ? 160 : ms);
        };
        if (this.taps <= 3) {
            this.showFrame(TAP_FRAME[this.taps - 1]);
            this.hooks.sfx('chest');
            this.hooks.haptic([12, 18, 26][this.taps - 1]);
            if (this.taps === 1) {
                react('r-bounce', 520);
                this.burst(14, 'violet', 0.7);
            }
            if (this.taps === 2) {
                react('r-tremble', 560);
                this.burst(10, 'violet', 0.5);
            }
            if (this.taps === 3) {
                react('r-shake', 680);
                this.burst(18, 'gold', 0.9);
            }
            return;
        }
        this.openSequence(stage);
    }
    openSequence(stage) {
        this.busy = true;
        this.hooks.sfx('open');
        this.hooks.haptic(40);
        stage.classList.add('is-opening');
        if (!this.reduced) {
            stage.classList.add('r-flash');
            this.burst(60, 'gold', 1.4);
            this.burst(26, 'violet', 1.1);
            this.burst(12, 'white', 1.2);
        }
        let t = 0;
        for (const [f, ms] of OPENING) {
            this.later(() => this.showFrame(f), t);
            t += this.reduced ? Math.max(ms, 120) : ms;
        }
        this.later(() => { stage.classList.remove('r-flash'); this.hooks.sfx('reward'); this.reveal(); }, t + 120);
    }
    /** the real rewards rise one by one, then « Récupérer » */
    reveal() {
        this.revealed = true;
        const hint = document.querySelector('#cc-body .cc-hint');
        if (hint)
            hint.hidden = true;
        const list = document.querySelector('#cc-body .cc-rewards');
        list?.classList.add('show');
        const n = list?.children.length ?? 0;
        for (let i = 0; i < n; i++)
            this.later(() => this.hooks.sfx(i < n - 1 ? 'coins' : 'achievement'), (this.reduced ? 80 : 260) * i + 150);
        this.later(() => {
            const b = document.querySelector('#cc-body .cc-claim');
            if (b) {
                b.hidden = false;
                b.focus({ preventScroll: true });
            }
            this.busy = false;
        }, (this.reduced ? 80 : 260) * n + 300);
    }
    claim() {
        const b = document.querySelector('#cc-body .cc-claim');
        if (b)
            b.disabled = true;
        const r = this.meta.claimCityChest(this.world);
        if (!r) {
            // already collected (another tab) or no longer available: nothing is paid twice
            this.ui.toast('Ce coffre a déjà été récupéré');
            this.close();
            return;
        }
        this.hooks.sfx('coins');
        this.hooks.haptic(30);
        this.revealed = false;
        this.taps = 0;
        this.close();
        this.hooks.claimed(r);
    }
    close() {
        this.stop();
        if (this.ui.isOpen('citychest'))
            this.ui.close('citychest');
    }
    /* ---------------------------------------------------------------- particles */
    burst(n, hue, power) {
        if (this.reduced)
            return;
        const cv = document.querySelector('#cc-body .cc-fx');
        if (!cv || !cv.width)
            return;
        const cx = cv.width / 2, cy = cv.height * 0.5;
        const k = cv.width / 320;
        for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
            const v = (90 + Math.random() * 260) * power * k;
            const max = 0.55 + Math.random() * 0.7;
            this.sparks.push({ x: cx + (Math.random() - 0.5) * 70 * k, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, r: (1.2 + Math.random() * 2.4) * k, hue });
        }
        if (!this.raf) {
            let last = performance.now();
            const step = (now) => { this.drawSparks(cv, Math.min(0.05, (now - last) / 1000)); last = now; this.raf = this.sparks.length ? requestAnimationFrame(step) : 0; };
            this.raf = requestAnimationFrame(step);
        }
    }
    drawSparks(cv, dt) {
        const g = cv.getContext('2d');
        if (!g) {
            this.sparks = [];
            return;
        }
        g.clearRect(0, 0, cv.width, cv.height);
        g.globalCompositeOperation = 'lighter';
        const col = { gold: '255, 206, 110', violet: '205, 130, 255', white: '255, 244, 236' };
        const k = cv.width / 320;
        this.sparks = this.sparks.filter((s) => (s.life -= dt) > 0);
        for (const s of this.sparks) {
            s.vy += 380 * k * dt;
            s.vx *= 0.985;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const a = Math.min(1, s.life / s.max * 1.6);
            const grd = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 4);
            grd.addColorStop(0, `rgba(${col[s.hue]}, ${a})`);
            grd.addColorStop(1, `rgba(${col[s.hue]}, 0)`);
            g.fillStyle = grd;
            g.beginPath();
            g.arc(s.x, s.y, s.r * 4, 0, Math.PI * 2);
            g.fill();
        }
        g.globalCompositeOperation = 'source-over';
    }
    /* ---------------------------------------------------------------- housekeeping */
    later(fn, ms) {
        this.timers.push(window.setTimeout(fn, ms));
    }
    /** window closed or re-rendered: stop timers and particles (state is kept for this session) */
    stop() {
        for (const t of this.timers)
            clearTimeout(t);
        this.timers = [];
        if (this.raf)
            cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.sparks = [];
        // an interrupted opening counts as opened: the rewards are shown directly next time
        if (this.taps >= 4)
            this.revealed = true;
        this.busy = false;
    }
    /** called by Ui when the modal is closed by the backdrop / Escape */
    onClosed() {
        this.stop();
    }
}
