/** DOM interface: screens, modals, HUD. No game logic. */
const $ = (id) => document.getElementById(id);
export function comboTier(combo) {
    return combo >= 10 ? 4 : combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
}
const TIER_LABEL = ['', 'Combo', 'Précision', 'Maîtrise', 'Légendaire'];
export class Ui {
    sfx(kind = 'click') {
        this.lastSfx = performance.now();
        this.onUiSound(kind);
    }
    constructor() {
        this.screens = {
            home: $('home'), hud: $('hud'), over: $('over'), objectives: $('objectives'), profile: $('profile'), shop: $('shop'), inventory: $('inventory'),
            construction: $('construction'), cresult: $('cresult'),
        };
        this.modals = {
            pause: $('pause'), settings: $('settings'), reward: $('reward'), name: $('name'), picker: $('picker'),
            revive: $('revive'), prep: $('prep'), buy: $('buy'), item: $('item'), level: $('level'), citychest: $('citychest'), ctuto: $('ctuto'),
        };
        this.nav = $('nav');
        /** called after a screen change (for the meta UI to refresh) */
        this.onScreen = () => { };
        this.stack = [];
        this.current = 'home';
        this.score = $('hud-score');
        this.lastScore = -1;
        this.bumpTimer = 0;
        this.toastTimer = 0;
        /** called when a modal is closed via its close button / Escape */
        this.onModalClosed = () => { };
        this.onUiSound = () => { };
        /** time of the last interface sound (a button that triggers its own sound skips the click) */
        this.lastSfx = 0;
        for (const [id, el] of Object.entries(this.modals)) {
            el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', (e) => {
                e.stopPropagation();
                this.close(id);
            }));
            // tap on the dim backdrop closes non-critical modals
            el.addEventListener('pointerdown', (e) => {
                if (e.target === el && id !== 'pause' && id !== 'revive')
                    this.close(id);
            });
        }
        document.addEventListener('keydown', (e) => {
            // focus rings only for keyboard users
            if (e.key === 'Tab' || e.key.startsWith('Arrow'))
                document.documentElement.classList.add('kbd');
            this.onKey(e);
        });
        document.addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'), { capture: true });
    }
    /* ------------------------------------------------------------ navigation */
    on(id, fn) {
        $(id).addEventListener('click', (e) => {
            e.stopPropagation();
            const t = performance.now();
            fn();
            if (this.lastSfx < t)
                this.sfx('click');
        });
    }
    show(screen) {
        this.current = screen;
        for (const [id, el] of Object.entries(this.screens))
            el.classList.toggle('on', id === screen);
        while (this.stack.length)
            this.closeSilently(this.stack[this.stack.length - 1]);
        const tabbed = screen === 'home' || screen === 'objectives' || screen === 'profile' || screen === 'shop' || screen === 'inventory' || screen === 'construction';
        this.nav.classList.toggle('on', tabbed);
        this.nav.querySelectorAll('[data-tab]').forEach((b) => {
            b.classList.toggle('on', b.dataset.tab === screen);
            if (b.dataset.tab === screen)
                b.setAttribute('aria-current', 'page');
            else
                b.removeAttribute('aria-current');
        });
        this.onScreen(screen);
        if (screen === 'home')
            requestAnimationFrame(() => $('btn-play').focus({ preventScroll: true }));
        if (screen === 'over')
            setTimeout(() => $('btn-again').focus({ preventScroll: true }), 350);
    }
    open(id) {
        if (this.stack.includes(id))
            return;
        this.stack.push(id);
        this.modals[id].classList.add('on');
        if (id !== 'revive')
            this.sfx('open');
        const first = this.modals[id].querySelector('.btn--lg, button, input');
        setTimeout(() => first?.focus({ preventScroll: true }), 30);
    }
    close(id) {
        if (!this.stack.includes(id))
            return;
        this.closeSilently(id);
        this.sfx('close');
        this.onModalClosed(id);
    }
    closeSilently(id) {
        this.stack = this.stack.filter((m) => m !== id);
        this.modals[id].classList.remove('on');
    }
    isOpen(id) {
        return this.stack.includes(id);
    }
    get topModal() {
        return this.stack.length ? this.stack[this.stack.length - 1] : null;
    }
    /** Keyboard: Escape closes the top modal, arrows move focus between visible buttons. */
    onKey(e) {
        const top = this.topModal;
        if (e.code === 'Escape' && top && top !== 'pause' && top !== 'revive') {
            e.preventDefault();
            this.close(top);
            return;
        }
        if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
            return;
        const root = top ? this.modals[top] : this.current !== 'hud' ? this.screens[this.current] : null;
        if (!root)
            return;
        const active = document.activeElement;
        if (active instanceof HTMLInputElement && active.type === 'range' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight'))
            return;
        const items = Array.from(root.querySelectorAll('button:not([disabled]), input')).filter((b) => b.offsetParent !== null);
        if (!items.length)
            return;
        e.preventDefault();
        const i = active ? items.indexOf(active) : -1;
        const dir = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1;
        items[(i + dir + items.length) % items.length].focus();
    }
    /* ------------------------------------------------------------ settings */
    bindSettings(s, onChange) {
        const slider = (id, key) => {
            const el = $(id);
            const out = $(`${id}-v`);
            const paint = () => {
                el.style.setProperty('--p', `${el.value}%`);
                out.textContent = el.value;
            };
            el.value = String(Math.round(s[key] * 100));
            paint();
            el.addEventListener('input', () => {
                s[key] = Number(el.value) / 100;
                paint();
                onChange(s);
            });
            // effects slider: preview the new level when released
            if (key === 'sfxVolume')
                el.addEventListener('change', () => this.sfx('click'));
        };
        slider('opt-music', 'musicVolume');
        slider('opt-sfx', 'sfxVolume');
        slider('opt-amb', 'ambienceVolume');
        const sw = (id, key) => {
            const el = $(id);
            el.checked = s[key];
            el.addEventListener('change', () => {
                s[key] = el.checked;
                this.sfx(el.checked ? 'toggleOn' : 'toggleOff');
                onChange(s);
            });
        };
        sw('opt-haptics', 'haptics');
        sw('opt-fps', 'showFps');
        const seg = $('opt-quality');
        const paintSeg = () => seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === s.quality)));
        paintSeg();
        seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => {
            e.stopPropagation();
            s.quality = b.dataset.v;
            paintSeg();
            this.sfx('click');
            onChange(s);
        }));
        $('fps').hidden = !s.showFps;
    }
    bindReset(onReset) {
        const box = $('reset-confirm');
        this.on('btn-reset', () => { box.hidden = false; $('btn-reset-no').focus(); });
        this.on('btn-reset-no', () => { box.hidden = true; });
        this.on('btn-reset-yes', () => { box.hidden = true; onReset(); });
    }
    setFpsVisible(v) { $('fps').hidden = !v; }
    setFps(text) {
        const el = $('fps');
        if (!el.hidden)
            el.textContent = text;
    }
    /* ------------------------------------------------------------ HUD */
    updateHud(score, height, combo, crystals, recordHeight, beatRecord) {
        if (score !== this.lastScore) {
            this.score.textContent = String(score);
            if (this.lastScore >= 0 && score > this.lastScore) {
                this.score.classList.add('bump');
                clearTimeout(this.bumpTimer);
                this.bumpTimer = window.setTimeout(() => this.score.classList.remove('bump'), 140);
            }
            this.lastScore = score;
        }
        this.score.classList.toggle('gold', beatRecord);
        $('hud-height').textContent = String(height);
        const showRec = recordHeight > 0 && !beatRecord;
        $('hud-rec').hidden = !showRec;
        $('hud-rec-n').textContent = String(recordHeight);
        $('hud-progress').hidden = !showRec;
        if (showRec)
            $('hud-progress-bar').style.width = `${Math.min(100, (height / recordHeight) * 100)}%`;
        const comboEl = $('hud-combo');
        if (combo >= 2) {
            const tier = comboTier(combo);
            const n = $('hud-combo-n');
            if (comboEl.hidden || n.textContent !== String(combo)) {
                n.textContent = String(combo);
                $('hud-combo-label').textContent = TIER_LABEL[tier];
                comboEl.dataset.tier = String(tier);
                comboEl.hidden = false;
                comboEl.style.animation = 'none';
                void comboEl.offsetWidth;
                comboEl.style.animation = '';
            }
        }
        else {
            comboEl.hidden = true;
        }
        $('hud-crystals').hidden = crystals <= 0;
        $('hud-crystals-n').textContent = String(crystals);
    }
    setBonusHud(b) {
        const set = (id, n, can, active = false) => {
            const el = $(id);
            el.hidden = n <= 0 && !active;
            el.disabled = !can;
            el.classList.toggle('active', active);
            el.querySelector('.n').textContent = String(n);
        };
        set('b-slow', b.slow, b.canSlow, b.slowOn);
        set('b-undo', b.undo, b.canUndo);
        $('st-shield').hidden = !b.shield;
        $('st-boost').hidden = !b.boost;
    }
    resetHud(recordHeight) {
        this.lastScore = -1;
        this.updateHud(0, 0, 0, 0, recordHeight, false);
    }
    /* ------------------------------------------------------------ screens content */
    setOver(d) {
        $('over-score').textContent = '0';
        $('over-height').textContent = String(d.height);
        $('over-perfects').textContent = String(d.perfects);
        $('over-combo').textContent = `×${d.bestCombo}`;
        $('over-coins').textContent = String(d.coins);
        $('over-crystals').textContent = String(d.crystals);
        $('over-xp').textContent = String(d.xp);
        $('over-level').textContent = String(d.level);
        $('over-record').hidden = !d.newRecord;
        // victory (new record) and defeat get two different moods
        $('over-card').classList.toggle('is-record', d.newRecord);
        $('over-title').textContent = d.newRecord ? 'Score' : 'Partie terminée';
        $('over-best').hidden = d.newRecord || !d.best;
        $('over-best-n').textContent = (d.best ?? 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
        $('over-boost').hidden = !d.boosted;
        $('over-levelup').hidden = d.levelsGained <= 0;
        const bar = $('over-xpbar');
        bar.style.width = '0%';
        setTimeout(() => (bar.style.width = `${Math.round(d.levelProgress * 100)}%`), 450);
        setTimeout(() => this.countUp($('over-score'), d.score), 250);
    }
    countUp(el, to) {
        const t0 = performance.now();
        const dur = Math.min(1100, 350 + to * 0.25);
        const step = () => {
            const k = Math.min(1, (performance.now() - t0) / dur);
            el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
            if (k < 1)
                requestAnimationFrame(step);
        };
        step();
    }
    toast(text, ms = 1800) {
        const t = $('toast');
        t.textContent = text;
        t.hidden = false;
        clearTimeout(this.toastTimer);
        this.toastTimer = window.setTimeout(() => (t.hidden = true), ms);
    }
}
