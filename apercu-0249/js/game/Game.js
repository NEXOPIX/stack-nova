import { syncAppHeight } from '../pwa/viewport.js';
import { RecordIds, WorldIds } from '../core/ids.js';
import { StackEngine } from '../gameplay/StackEngine.js';
import { Projection, layoutScale } from '../render/Projection.js';
import { TowerRenderer } from '../render/TowerRenderer.js';
import { Fx } from '../fx/Fx.js';
import { winEffect } from '../fx/Effects.js';
import { BuildFx } from '../fx/BuildFx.js';
import { BreakFx } from '../fx/BreakFx.js';
import { AudioEngine } from '../audio/AudioEngine.js';
import { Ui, comboTier } from '../ui/Ui.js';
import { SaveManager, freshSave } from '../save/SaveManager.js';
import { buildExport, parseImport } from '../save/transfer.js';
import { loadPhoto, savePhoto } from '../save/PhotoStore.js';
import { BUILD } from '../env.js';
import { IMPORT_RESTART_KEY } from '../pwa/updateUi.js';
import { Meta } from '../meta/Meta.js';
import { MetaUi } from '../ui/MetaUi.js';
import { ShopUi } from '../ui/ShopUi.js';
import { InventoryUi } from '../ui/InventoryUi.js';
import { CurrencyIds as CIds } from '../core/ids.js';
import { EndlessMode } from '../modes/GameMode.js';
import { ConstructionMode } from '../modes/construction/ConstructionMode.js';
import { levelById } from '../modes/construction/cities.js';
import { ConstructionUi } from '../ui/ConstructionUi.js';
import { CityChestUi } from '../ui/CityChestUi.js';
import { ConstructionTutorial } from '../ui/ConstructionTutorial.js';
import { availableWorlds, createWorld } from '../worlds/registry.js';
import { ITEM_BY_ID } from '../meta/catalog.js';
/** Camera framing (fractions of the viewport height). */
const VP_Y = 0.3; // camera eye level (higher = flatter, less top-down view)
const TOP_Y = 0.56; // where the roof of the tower sits while playing
const HOME_TOP_Y = 0.55; // roof position on the home screen
/** hover gap of the incoming floor, as a fraction of a floor height */
const HOVER = 0.14;
/** Second Life (bonus.revive): floors the tower goes back after a fatal miss, and the rewind animation (seconds) */
const SECOND_LIFE_FLOORS = 5;
const REWIND_STAGGER = 0.085;
const REWIND_EACH = 0.3;
export class Game {
    constructor() {
        this.bgDpr = 1;
        this.bgAge = 1;
        this.bgAlt = -1;
        this.bgS0 = -1;
        this.lastDt = 0;
        this.colX = 0;
        this.colW = 1;
        this.flashEl = document.getElementById('flash');
        this.W = 1;
        this.H = 1;
        this.dpr = 1;
        this.quality = 2;
        this.mode = new EndlessMode();
        this.proj = new Projection();
        this.fx = new Fx();
        /** construction skins (shop): played on perfect placements */
        this.buildFx = new BuildFx();
        /** destruction skins (shop): played when a piece falls into the void */
        this.breakFx = new BreakFx();
        this.audio = new AudioEngine();
        this.ui = new Ui();
        this.save = new SaveManager();
        /** true while the studio intro covers the screen (see setRenderPaused) */
        this.renderPaused = false;
        this.state = 'home';
        /** game clock (ms) — frozen while paused / hidden */
        this.gameTime = 0;
        this.lastFrame = 0;
        this.s0Base = 0.02;
        this.camYTarget = 0;
        this.s0Target = 0.02;
        this.camXTarget = 0;
        this.debris = [];
        this.flashMap = new Map();
        /* game-feel state (visual only) */
        this.settleIndex = -1;
        this.settleT = 1;
        this.kickY = 0;
        this.kickV = 0;
        this.swayT = 9;
        this.swayAmp = 0;
        this.pulses = [];
        this.anim = {
            hover: 0,
            settleIndex: -1,
            settleOffset: 0,
            highlight: (i) => this.highlightOf(i),
            highlightColor: (i) => this.highlightColorOf(i),
            sway: (i, n) => this.swayOf(i, n),
        };
        this.stateTimer = 0;
        this.muteMemory = [0.7, 0.85, 0.6];
        /** record height when the run started, and whether it was beaten */
        this.recordAtStart = 0;
        /** Construction level being played (null = Infinite mode) */
        this.level = null;
        /** level chosen on the level sheet, waiting for the preparation sheet */
        this.pendingLevel = null;
        /** perfect drops in a row since the first floor of the run */
        this.perfectStart = 0;
        this.perfectStartOpen = true;
        /* bonuses of the current run */
        this.shieldActive = false;
        this.boostActive = false;
        this.revivedThisRun = false;
        /** Second Life: the floors taken off, vanishing upward one after the other (top first) */
        this.rewindFx = null;
        /** game time before which taps are ignored (Second Life: the rewind, then the block coming in) */
        this.inputHoldUntil = 0;
        this.undoneThisFloor = false;
        this.bonusesUsed = [];
        /** small scheduler for delayed cosmetic effects (real time) */
        this.later = [];
        /** revive offer open: the dying sequence waits for the player's answer */
        this.reviveOffer = false;
        this.reviveDeadline = 0;
        this.recordBeaten = false;
        // performance monitor
        this.frameTimes = [];
        this.fpsTimer = 0;
        this.playTime = 0;
        this.downgrades = 0;
        this.fps = 60;
        /* ================================================================ shop previews (real renders) */
        this.previews = new Map();
        /* ================================================================ loop */
        this.frame = (now) => {
            requestAnimationFrame(this.frame);
            const rawDt = now - this.lastFrame;
            this.lastFrame = now;
            if (document.hidden || this.renderPaused)
                return;
            this.audio.update();
            const dtMs = Math.min(100, Math.max(0, rawDt));
            const dt = dtMs / 1000;
            if (this.state === 'playing') {
                this.gameTime += dtMs;
                this.playTime += dt;
            }
            this.lastDt = dt;
            this.update(dt);
            this.render();
            this.monitor(rawDt, dt);
        };
        this.canvas = document.getElementById('stage');
        this.ctx = this.canvas.getContext('2d');
        this.bgCanvas = document.getElementById('bg');
        this.bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
        this.world = createWorld(WorldIds.SPACE);
        this.engine = new StackEngine(this.mode.config, 1);
        this.renderer = new TowerRenderer(this.engine.cfg, this.world);
        this.audio.setTheme(this.world.audio);
        const st = this.save.data.settings;
        this.audio.setSfxVolume(st.sfxVolume);
        this.audio.setMusicVolume(st.musicVolume);
        this.audio.setAmbienceVolume(st.ambienceVolume);
        this.applyQualityPreset(st.quality, false);
        this.meta = new Meta(this.save, this.world.id, this.mode.id);
        this.bindUi();
        this.metaUi = new MetaUi(this.ui, this.meta, {
            reward: () => this.audio.reward(),
            click: () => { this.audio.unlock(); this.audio.ui(); },
            achievement: () => this.audio.ui('achievement'),
            haptic: (ms) => this.haptic(ms),
            sfx: (k) => this.audio.ui(k),
        }, () => { this.pendingLevel = null; this.startRun(); });
        this.shopUi = new ShopUi(this.ui, this.meta, {
            reward: () => this.audio.reward(),
            click: () => { this.audio.unlock(); this.audio.ui(); },
            achievement: () => this.audio.ui('achievement'),
            haptic: (ms) => this.haptic(ms),
            sfx: (k) => this.audio.ui(k),
        }, { skin: (id) => this.previewSkin(id), theme: (w) => this.previewTheme(w) }, () => this.ui.show('objectives'));
        this.metaUi.openShop = (cat, sub, filter) => this.shopUi.open(cat, sub, filter);
        this.inventoryUi = new InventoryUi(this.ui, this.meta, {
            reward: () => this.audio.reward(),
            click: () => this.audio.ui('click'),
            achievement: () => this.audio.ui('achievement'),
            haptic: (ms) => this.haptic(ms),
            sfx: (k) => this.audio.ui(k),
        }, {
            preview: (it) => this.shopUi.preview(it),
            openShop: (cat, sub) => this.shopUi.open(cat, sub, 'all'),
            openPhotoPicker: () => this.metaUi.openAvatarPicker(),
        });
        this.metaUi.openInventory = (cat, sub) => this.inventoryUi.open(cat, sub);
        this.ctutorial = new ConstructionTutorial(this.meta, this.ui);
        this.cityChestUi = new CityChestUi(this.meta, this.ui, {
            sfx: (k) => this.audio.ui(k),
            haptic: (ms) => this.haptic(ms),
            preview: (it) => this.shopUi.preview(it, true),
            claimed: (r) => {
                this.metaUi.toastAchievements(r.achievements.map((x) => x.ach));
                if (r.claim.grant.levelsReached.length)
                    this.metaUi.toastLevels(r.claim.grant.levelsReached);
                this.ui.toast('Récompense de la ville récupérée !');
                if (this.ui.current === 'construction')
                    this.constructionUi.renderCity();
            },
        });
        this.constructionUi = new ConstructionUi(this.meta, this.ui, {
            play: (id) => this.requestLevel(id),
            back: () => this.goHome(),
            chestReady: (w) => this.cityChestUi.available(w),
            openChest: (w) => this.cityChestUi.open(w),
            autoChest: (w, ms) => this.cityChestUi.autoOpen(w, ms, () => this.ui.current === 'cresult' || this.ui.current === 'construction'),
            tutorial: () => this.ctutorial.open(),
            openShop: () => this.shopUi.open('themes'),
            firstVisit: () => {
                if (!this.ctutorial.shouldAutoShow())
                    return false;
                window.setTimeout(() => { if (this.ui.current === 'construction' && !this.ui.topModal)
                    this.ctutorial.open(); }, 350);
                return true;
            },
        });
        // Aubefort: the ambience of its city screen (day / night), on the ambience volume
        this.constructionUi.onCityAmbience = (w, night) => this.audio.setCityAmbience(w, night);
        this.constructionUi.refreshHome();
        this.meta.onChange(() => this.constructionUi.refreshHome());
        const prevScreen = this.ui.onScreen;
        this.ui.onScreen = (sc) => {
            prevScreen(sc);
            if (sc === 'shop')
                this.shopUi.render();
            if (sc === 'inventory')
                this.inventoryUi.render();
            // back to the home tab after a Construction result: clear the finished level from the scene
            if (sc === 'home' && this.state === 'over' && this.level)
                this.goHome();
            if (sc === 'construction')
                this.constructionUi.renderCity();
            // leaving a Career result: its victory cue stops with a short fade
            if (sc !== 'cresult')
                this.audio.stopVictory();
            this.constructionUi.onScreen(sc);
        };
        // equipping or buying elsewhere keeps the inventory in sync
        this.meta.onChange(() => { if (this.ui.current === 'inventory')
            this.inventoryUi.render(); });
        this.bindInput();
        this.bindLifecycle();
        this.applyCosmetics();
        this.meta.onChange(() => this.applyCosmetics());
        this.resize();
        this.snapCamera();
        this.ui.show('home');
        this.lastFrame = performance.now();
        requestAnimationFrame(this.frame);
    }
    /* ================================================================ setup */
    bindUi() {
        const ui = this.ui;
        // the context is only created by real gestures (pointerdown/keydown listeners), never by a sound request
        ui.onUiSound = (k) => this.audio.ui(k);
        ui.onModalClosed = (id) => { if (id === 'pause')
            this.resume(); if (id === 'citychest')
            this.cityChestUi?.onClosed(); if (id === 'ctuto')
            this.ctutorial?.onClosed(); };
        ui.on('btn-play', () => this.requestRun());
        ui.on('btn-construction', () => { this.audio.unlock(); this.audio.prepareVictory(); this.constructionUi.openCity(); });
        ui.on('b-slow', () => this.useSlow());
        ui.on('b-undo', () => this.useUndo());
        ui.on('btn-revive-yes', () => this.acceptRevive());
        ui.on('btn-revive-no', () => this.declineRevive());
        ui.on('btn-prep-go', () => this.startRun());
        ui.on('btn-again', () => this.requestRun());
        ui.on('btn-pause', () => this.pause());
        ui.on('btn-resume', () => this.resume());
        ui.on('btn-restart', () => (this.level ? this.requestLevel(this.level.id) : this.requestRun()));
        ui.on('btn-home', () => (this.level ? this.quitToCity() : this.goHome()));
        ui.on('btn-over-home', () => this.goHome());
        ui.on('btn-settings', () => ui.open('settings'));
        ui.on('btn-pause-settings', () => ui.open('settings'));
        const s = this.save.data.settings;
        ui.bindSettings(s, (n) => {
            // `n` is the live settings object of the save
            this.save.data.settings = n;
            this.audio.setSfxVolume(n.sfxVolume);
            this.audio.setMusicVolume(n.musicVolume);
            this.audio.setAmbienceVolume(n.ambienceVolume);
            ui.setFpsVisible(n.showFps);
            this.applyQualityPreset(n.quality, true);
            this.save.touch();
        });
        ui.bindReset(() => {
            const settings = this.save.data.settings;
            this.save.data = freshSave();
            this.save.data.settings = settings;
            this.save.flush();
            this.meta.tick();
            this.metaUi.refresh();
            ui.close('settings');
            ui.toast('Progression réinitialisée');
        });
        this.bindTransfer();
        // audio unlock: the engine listens itself to the gestures the browsers accept (the release of a touch, a click,
        // a key) — not to the start of a touch, which iOS Safari does not count (0.24.2)
    }
    /** auto = adaptive from high; others are fixed. */
    applyQualityPreset(p, live) {
        const q = p === 'low' ? 0 : p === 'balanced' ? 1 : 2;
        this.downgrades = p === 'auto' ? 0 : 99;
        if (!live) {
            this.quality = q;
            return;
        }
        if (p === 'auto' && this.quality < 2)
            return; // keep what the adaptive system chose
        this.setQuality(q);
    }
    bindInput() {
        const onTap = (stamp) => {
            if (this.state !== 'playing')
                return;
            // Second Life: while the tower rewinds and until the block comes in again, taps do nothing (a tap there used
            // to drop the block at its start, off the tower: a second loss at once)
            if (this.gameTime < this.inputHoldUntil)
                return;
            this.drop(this.tapTime(stamp));
        };
        document.getElementById('app').addEventListener('pointerdown', (e) => {
            const t = e.target;
            if (t && t.closest('button, input, label, .card, .modal, .chip, .panel, .nav, .toasts'))
                return;
            e.preventDefault();
            if (!e.isPrimary && e.pointerType === 'touch') {
                // a second finger is still a valid tap
            }
            onTap(e.timeStamp);
        }, { passive: false });
        // block browser gestures (double-tap zoom, long-press menu)
        const app = document.getElementById('app');
        const isUi = (t) => !!t?.closest?.('button, input, label, .card, .modal, .chip, .panel, .nav, .toasts');
        // block browser gestures on the play area only (double-tap zoom, long-press menu)
        app.addEventListener('touchstart', (e) => { if (!isUi(e.target))
            e.preventDefault(); }, { passive: false });
        app.addEventListener('contextmenu', (e) => e.preventDefault());
        window.addEventListener('keydown', (e) => {
            if (e.repeat || e.defaultPrevented)
                return;
            if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
                if (this.state === 'playing') {
                    e.preventDefault();
                    onTap(e.timeStamp);
                }
                else if (this.state === 'home' && !this.ui.topModal && e.code === 'Space' && this.ui.current === 'home') {
                    e.preventDefault();
                    this.requestRun();
                }
                else if (this.state === 'over' && e.code === 'Space' && !this.ui.topModal) {
                    e.preventDefault();
                    this.requestRun();
                }
            }
            else if (e.code === 'Escape' || e.code === 'KeyP') {
                if (this.state === 'playing') {
                    e.preventDefault();
                    this.pause();
                }
                else if (this.state === 'paused' && this.ui.topModal === 'pause') {
                    e.preventDefault();
                    this.resume();
                }
            }
            else if (e.code === 'KeyM') {
                const st = this.save.data.settings;
                const muted = st.musicVolume === 0 && st.sfxVolume === 0 && st.ambienceVolume === 0;
                this.muteMemory = muted ? this.muteMemory : [st.musicVolume, st.sfxVolume, st.ambienceVolume];
                [st.musicVolume, st.sfxVolume, st.ambienceVolume] = muted ? this.muteMemory : [0, 0, 0];
                this.audio.setMusicVolume(st.musicVolume);
                this.audio.setSfxVolume(st.sfxVolume);
                this.audio.setAmbienceVolume(st.ambienceVolume);
                this.ui.toast(muted ? 'Son activé' : 'Son coupé (M)');
                this.save.touch();
            }
            else if (e.code === 'KeyF') {
                this.toggleFullscreen();
            }
            else if (e.code === 'KeyS' && this.state === 'playing') {
                this.useSlow();
            }
            else if ((e.code === 'KeyU' || e.code === 'Backspace') && this.state === 'playing') {
                e.preventDefault();
                this.useUndo();
            }
        });
        app.addEventListener('dblclick', (e) => e.preventDefault());
    }
    bindLifecycle() {
        const hide = () => {
            if (this.state === 'playing')
                this.pause();
            this.audio.suspend();
            this.save.flush();
        };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden)
                hide();
            else {
                this.audio.resume();
                this.lastFrame = performance.now();
            }
        });
        window.addEventListener('pagehide', hide);
        window.addEventListener('blur', () => { if (this.state === 'playing')
            this.pause(); });
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
        window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
    }
    /**
     * Convert an input event timestamp to game time. Events carry the exact hardware
     * time, so precision does not depend on the frame rate.
     */
    tapTime(stamp) {
        const now = performance.now();
        let s = stamp;
        if (!(s > 0) || Math.abs(s - now) > 1000)
            s = now; // non high-res timestamp
        const delta = Math.max(-100, Math.min(100, s - this.lastFrame));
        return Math.max(this.engine.moving?.spawnTime ?? 0, this.gameTime + delta);
    }
    resize() {
        // the canvas is measured on its own box (#app, height from pwa/viewport.ts): the drawing always matches what
        // is on screen, including on the iPhone home-screen app
        syncAppHeight();
        const vv = window.visualViewport;
        const box = document.getElementById('app')?.getBoundingClientRect();
        const w = Math.round(box?.width || (vv?.width ?? window.innerWidth));
        const h = Math.round(box?.height || (vv?.height ?? window.innerHeight));
        const cap = this.quality === 2 ? 2 : this.quality === 1 ? 1.5 : 1;
        // pixel budget per quality level: big monitors render at a slightly lower internal
        // resolution (uniform scale, never stretched) instead of dropping frames
        const budget = [1.3e6, 2.4e6, 4.2e6][this.quality];
        let dpr = Math.min(window.devicePixelRatio || 1, cap);
        if (w * h * dpr * dpr > budget)
            dpr = Math.sqrt(budget / (w * h));
        this.W = w;
        this.H = h;
        this.dpr = dpr;
        // the animated layer only covers a column around the tower (whole width in portrait)
        const base = this.s0BaseFor(w, h) * this.engine.cfg.baseWidth;
        const colW = Math.min(w, Math.max(h * 0.95, base * 3.2));
        this.colX = Math.round((w - colW) / 2);
        this.colW = Math.round(colW);
        this.canvas.style.left = `${this.colX}px`;
        this.canvas.style.width = `${this.colW}px`;
        this.canvas.width = Math.round(this.colW * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.bgDpr = Math.min(dpr, this.quality === 2 ? 1.5 : 1, Math.sqrt((budget * 0.4) / (w * h)));
        this.bgCanvas.width = Math.round(w * this.bgDpr);
        this.bgCanvas.height = Math.round(h * this.bgDpr);
        this.bgAge = 1;
        this.s0Base = layoutScale(w, h, this.engine.cfg.baseWidth);
        this.proj.cx = w / 2;
        this.proj.vpY = h * VP_Y;
        this.renderer.setScale(this.s0Base, dpr);
        this.renderer.quality = this.quality;
        this.fx.quality = this.quality;
        this.buildFx.quality = this.quality;
        this.breakFx.quality = this.quality;
        this.world.resize(w, h, dpr, this.quality);
        this.updateCameraTarget();
        if (this.state !== 'over' && this.state !== 'dying') {
            this.proj.s0 = this.s0Base;
            this.proj.camY = this.camYTarget;
        }
    }
    s0BaseFor(w, h) {
        return layoutScale(w, h, this.engine.cfg.baseWidth);
    }
    setQuality(q) {
        if (q === this.quality)
            return;
        this.quality = q;
        this.resize();
    }
    /* ================================================================ flow */
    toggleFullscreen() {
        try {
            if (document.fullscreenElement)
                document.exitFullscreen();
            else
                document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => { });
        }
        catch { /* not allowed in this context */ }
    }
    /** a short tower in the current world, wearing the given skin */
    previewSkin(skinId) {
        const key = `skin:${this.world.id}:${skinId}`;
        const hit = this.previews.get(key);
        if (hit)
            return hit;
        const url = this.renderPreview(this.world, skinId, 240, 240, false);
        this.previews.set(key, url);
        return url;
    }
    /** the world's own scenery with a small tower */
    previewTheme(worldId) {
        const key = `theme:${worldId}`;
        const hit = this.previews.get(key);
        if (hit)
            return hit;
        if (!availableWorlds().includes(worldId))
            return '';
        const w = createWorld(worldId);
        const url = this.renderPreview(w, 'skin.classic', 400, 240, true);
        this.previews.set(key, url);
        return url;
    }
    renderPreview(world, skinId, W, H, scenery) {
        const dpr = 2;
        const c = document.createElement('canvas');
        c.width = W * dpr;
        c.height = H * dpr;
        const g = c.getContext('2d');
        g.scale(dpr, dpr);
        const cfg = this.engine.cfg;
        const p = new Projection();
        p.s0 = (Math.min(W * 0.42, H * 0.5)) / cfg.baseWidth;
        p.cx = W / 2;
        p.vpY = H * 0.12;
        const floors = 6;
        p.camY = (floors + 1) * cfg.floorHeight + (H * 0.42 - H * 0.12) / p.s0;
        const r = new TowerRenderer(cfg, world);
        r.setScale(p.s0, dpr);
        r.setSkin(skinId);
        if (scenery) {
            world.resize(W, H, 1, 1);
            world.drawBackground(g, { altitude: 0, towerTop: 0, proj: p });
            world.drawGround(g, { altitude: 0, towerTop: 0, proj: p }, cfg.baseWidth, cfg.depth);
        }
        else {
            const bg = g.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.4, W * 0.8);
            bg.addColorStop(0, '#2a1d5a');
            bg.addColorStop(1, '#0a0718');
            g.fillStyle = bg;
            g.fillRect(0, 0, W, H);
        }
        const fl = [{ index: 0, kind: 'base', x0: -cfg.baseWidth / 2, w: cfg.baseWidth, perfect: true }];
        let x0 = -cfg.baseWidth / 2, w = cfg.baseWidth;
        for (let i = 1; i <= floors; i++) {
            if (i % 3 === 0) {
                w -= 700;
                x0 += 300;
            }
            fl.push({ index: i, kind: (i === 4 ? 'crystal' : 'normal'), x0, w, perfect: true });
        }
        const anim = { hover: 0, settleIndex: -1, settleOffset: 0, highlight: () => 0, highlightColor: () => '#fff', sway: () => 0 };
        r.drawTower(g, p, fl, null, 0, H, anim);
        return c.toDataURL('image/jpeg', 0.86);
    }
    /** Equipped skin (and theme) follow the profile at any time outside a run. */
    applyCosmetics() {
        this.buildFx.preload(this.meta.data.profile.fxBuild);
        this.breakFx.preload(this.meta.data.profile.fxBreak);
        this.renderer.setSkin(this.meta.data.profile.skin);
        // the equipped theme is the world being played; switching waits for the end of a run
        const wid = (ITEM_BY_ID.get(this.meta.data.profile.theme)?.world ?? WorldIds.SPACE);
        if (wid !== this.world.id && !this.level && (this.state === 'home' || this.state === 'over'))
            this.setWorld(wid);
    }
    setWorld(id) {
        if (!availableWorlds().includes(id))
            return;
        this.world = createWorld(id);
        this.renderer.setWorld(this.world);
        this.audio.setTheme(this.world.audio);
        this.meta.world = id;
        this.bgAge = 1;
        this.resize();
        this.snapCamera();
        this.metaUi?.refresh();
    }
    /** JOUER: if the player owns start bonuses, show the preparation sheet first. */
    requestRun() {
        this.pendingLevel = null;
        this.prepOrStart();
    }
    /** Construction: play a level (from the level sheet, the result screen or the pause menu). */
    requestLevel(levelId) {
        const v = this.meta.construction.level(levelId);
        const f = levelById(levelId);
        if (!v || !f || !v.unlocked || !this.meta.construction.canPlay(f.city.world)) {
            this.ui.toast('Ce niveau n’est pas encore disponible');
            return;
        }
        // v0.17: a mission at 3/3 stars is validated for good and can no longer be played
        if (v.perfect) {
            this.ui.toast('Mission parfaite · 3/3 étoiles : déjà validée');
            return;
        }
        this.pendingLevel = levelId;
        if (this.ui.isOpen('pause'))
            this.ui.close('pause');
        this.audio.prepareVictory(f.city.world);
        this.prepOrStart();
    }
    prepOrStart() {
        this.audio.unlock();
        const w = this.meta.wallet;
        if (w.bonusCount('bonus.shield') > 0 || w.bonusCount('bonus.boost') > 0) {
            const f = this.pendingLevel ? levelById(this.pendingLevel) : null;
            this.metaUi.openPrep(f ? `Niveau ${f.level.n} · ${f.city.buildings.find((b) => b.id === f.level.building)?.name ?? f.city.name}` : 'Mode infini');
            return;
        }
        this.startRun();
    }
    startRun() {
        this.audio.unlock();
        this.audio.ui('start');
        this.audio.setMode('play');
        if (this.ui.isOpen('prep'))
            this.ui.close('prep');
        const lo = this.meta.takeLoadout();
        this.shieldActive = lo.shield;
        this.boostActive = lo.boost;
        if (lo.boost)
            this.audio.ui('boost');
        else if (lo.shield)
            this.audio.ui('shield');
        this.revivedThisRun = false;
        this.undoneThisFloor = true;
        this.reviveOffer = false;
        this.bonusesUsed = [];
        if (lo.shield)
            this.bonusesUsed.push('bonus.shield');
        if (lo.boost)
            this.bonusesUsed.push('bonus.boost');
        // mode of this run: a Construction level (its own parameters and fixed seed) or the Infinite mode
        const lvl = this.pendingLevel ? levelById(this.pendingLevel) : undefined;
        this.level = lvl?.level ?? null;
        this.mode = this.level ? new ConstructionMode(this.level) : new EndlessMode();
        if (lvl && this.world.id !== lvl.city.world)
            this.setWorld(lvl.city.world);
        if (!lvl) {
            const wid = (ITEM_BY_ID.get(this.meta.data.profile.theme)?.world ?? WorldIds.SPACE);
            if (wid !== this.world.id)
                this.setWorld(wid);
        }
        this.engine = new StackEngine(this.mode.config, this.level ? this.level.seed : (Math.random() * 2 ** 31) | 0);
        this.debris = [];
        this.rewindFx = null;
        this.inputHoldUntil = 0;
        this.flashMap.clear();
        this.pulses = [];
        this.swayAmp = 0;
        this.settleIndex = -1;
        this.fx.clear();
        this.buildFx.clear();
        this.breakFx.clear();
        this.engine.start(this.gameTime + 280);
        this.state = 'playing';
        this.playTime = 0;
        // the record line belongs to the Infinite mode
        this.recordAtStart = this.level ? 0 : this.meta.best(RecordIds.BEST_HEIGHT);
        this.perfectStart = 0;
        this.perfectStartOpen = true;
        this.recordBeaten = false;
        this.ui.resetHud(this.recordAtStart);
        this.constructionUi.startHud(this.level);
        this.ui.show('hud');
        this.refreshBonusHud();
        this.updateCameraTarget();
    }
    /* ================================================================ in-run bonuses */
    refreshBonusHud() {
        const w = this.meta.wallet;
        const e = this.engine;
        this.ui.setBonusHud({
            slow: w.bonusCount('bonus.slow'), undo: w.bonusCount('bonus.undo'),
            slowOn: e.slowLeft > 0, canSlow: this.state === 'playing' && e.slowLeft === 0 && w.bonusCount('bonus.slow') > 0,
            canUndo: this.state === 'playing' && e.canUndo() && !this.undoneThisFloor && w.bonusCount('bonus.undo') > 0,
            shield: this.shieldActive, boost: this.boostActive,
        });
    }
    useSlow() {
        if (this.state !== 'playing' || this.engine.slowLeft > 0)
            return;
        const t = this.tapTime(performance.now());
        if (!this.meta.useBonus('bonus.slow'))
            return;
        this.engine.slow(t, 5, 0.65);
        this.bonusesUsed.push('bonus.slow');
        this.audio.bonus('slow');
        this.fx.popup('RALENTI', '5 étages', this.engine.top.x0 + this.engine.top.w / 2, (this.engine.floors.length) * this.engine.cfg.floorHeight, '#86d9e6', false);
        this.refreshBonusHud();
    }
    useUndo() {
        if (this.state !== 'playing' || this.undoneThisFloor || !this.engine.canUndo())
            return;
        const t = this.tapTime(performance.now());
        if (!this.meta.useBonus('bonus.undo'))
            return;
        const removed = this.engine.top;
        this.engine.undo(t);
        this.undoneThisFloor = true;
        this.bonusesUsed.push('bonus.undo');
        // the removed floor dissolves upward and the cut piece disappears
        const H = this.engine.cfg.floorHeight;
        this.fx.burst(removed.x0 + removed.w / 2, (removed.index + 0.5) * H, this.engine.cfg.depth / 2, 30, '#cbb8ff', { speed: 2200, up: 2600, life: 0.6, spreadX: removed.w, grav: -800 });
        this.debris = this.debris.filter((d) => d.index !== removed.index);
        this.breakFx.drop(removed.index);
        if (this.perfectStart > 0 && this.perfectStartOpen)
            this.perfectStart--;
        this.audio.bonus('undo');
        this.fx.popup('ANNULÉ', 'largeur rendue', removed.x0 + removed.w / 2, removed.index * H, '#cbb8ff', false);
        this.ui.updateHud(this.engine.score, this.engine.height, this.engine.combo, this.engine.crystals, this.recordAtStart, this.recordBeaten);
        this.constructionUi.updateHud(this.engine.height, this.engine.perfects, this.engine.top.w / this.engine.cfg.baseWidth);
        this.updateCameraTarget();
        this.refreshBonusHud();
    }
    /** Revive offer accepted. */
    acceptRevive() {
        if (!this.reviveOffer)
            return;
        this.reviveOffer = false;
        this.ui.close('revive');
        if (!this.meta.useBonus('bonus.revive')) {
            this.stateTimer = 0.5;
            return;
        }
        this.revivedThisRun = true;
        this.bonusesUsed.push('bonus.revive');
        this.secondLife();
    }
    /**
     * Second Life (0.24.3): the tower goes back SECOND_LIFE_FLOORS validated floors (down to the foundation at most)
     * and the run goes on from there, as it was then: a wider and slower block, a real chance. The floors taken off
     * vanish upward one after the other (a rewind), the camera comes down, then the block comes in.
     */
    secondLife() {
        const e = this.engine;
        const n = Math.min(SECOND_LIFE_FLOORS, e.height);
        const animMs = n ? ((n - 1) * REWIND_STAGGER + REWIND_EACH) * 1000 : 0;
        const removed = e.rewind(SECOND_LIFE_FLOORS, this.gameTime, animMs + 250);
        if (!removed) {
            this.resumeAfterMiss('SECONDE CHANCE');
            return;
        } // no history (cannot happen in a run): same floor
        this.state = 'playing';
        this.rewindFx = removed.length ? { floors: removed, t: 0 } : null;
        this.inputHoldUntil = e.moving.spawnTime;
        for (const f of removed) {
            this.debris = this.debris.filter((d) => d.index !== f.index);
            this.breakFx.drop(f.index);
            this.flashMap.delete(f.index);
        }
        this.swayAmp = 0;
        this.undoneThisFloor = false;
        // the « perfect start » counts the perfect floors from the foundation: recount it on the floors that remain
        let ps = 0;
        while (ps < e.height && e.floors[ps + 1].perfect)
            ps++;
        this.perfectStart = ps;
        this.perfectStartOpen = ps === e.height;
        const H = e.cfg.floorHeight, top = e.top;
        this.fx.flashColor = '150,220,255';
        this.fx.flash = 0.45;
        this.fx.ripple(top.x0, top.w, e.floors.length * H, 0, e.cfg.depth, '#86d9e6', true);
        this.fx.popup('SECONDE CHANCE', removed.length ? `${removed.length} étage${removed.length > 1 ? 's' : ''} en arrière` : 'la partie continue', top.x0 + top.w / 2, e.floors.length * H, '#86d9e6', true);
        this.audio.bonus('revive');
        this.audio.setMode('play');
        this.ui.updateHud(e.score, e.height, e.combo, e.crystals, this.recordAtStart, this.recordBeaten);
        this.constructionUi.updateHud(e.height, e.perfects, e.top.w / e.cfg.baseWidth);
        this.updateCameraTarget();
        this.refreshBonusHud();
    }
    declineRevive() {
        if (!this.reviveOffer)
            return;
        this.reviveOffer = false;
        this.ui.close('revive');
    }
    resumeAfterMiss(label) {
        const e = this.engine;
        e.revive(this.gameTime);
        this.state = 'playing';
        this.swayAmp *= 0.3;
        this.fx.flashColor = '150,220,255';
        this.fx.flash = 0.5;
        const H = e.cfg.floorHeight;
        this.fx.ripple(e.top.x0, e.top.w, (e.floors.length) * H, 0, e.cfg.depth, '#86d9e6', true);
        this.fx.popup(label, 'la partie continue', e.top.x0 + e.top.w / 2, e.floors.length * H, '#86d9e6', true);
        if (label !== 'BOUCLIER')
            this.audio.bonus('revive');
        this.audio.setMode('play');
        this.updateCameraTarget();
        this.refreshBonusHud();
    }
    pause() {
        if (this.state !== 'playing')
            return;
        this.state = 'paused';
        this.audio.setMode('pause');
        const e = this.engine;
        document.getElementById('pause-sub').textContent = `${e.score.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} points · ${e.height} étage${e.height > 1 ? 's' : ''}`;
        this.ui.open('pause');
        this.save.flush();
    }
    resume() {
        if (this.state !== 'paused')
            return;
        this.state = 'playing';
        this.audio.setMode('play');
        this.lastFrame = performance.now();
        if (this.ui.isOpen('settings'))
            this.ui.close('settings');
        if (this.ui.isOpen('pause'))
            this.ui.close('pause');
    }
    /** Construction: leave the level (pause menu) and go back to the city. */
    quitToCity() {
        this.goHome();
        this.constructionUi.openCity();
    }
    goHome() {
        this.level = null;
        this.pendingLevel = null;
        this.mode = new EndlessMode();
        this.constructionUi?.startHud(null);
        this.audio.setMode('menu');
        this.engine.reset();
        this.debris = [];
        this.rewindFx = null;
        this.fx.clear();
        this.buildFx.clear();
        this.breakFx.clear();
        this.state = 'home';
        this.applyCosmetics();
        this.ui.show('home');
        this.updateCameraTarget();
    }
    haptic(ms) {
        if (!this.save.data.settings.haptics)
            return;
        try {
            navigator.vibrate?.(ms);
        }
        catch { /* not allowed */ }
    }
    /* ================================================================ drop */
    drop(t) {
        const e = this.engine;
        const H = e.cfg.floorHeight;
        const D = e.cfg.depth;
        const prev = e.top;
        const r = e.drop(t);
        const y = r.height * H; // joint level: bottom of the new floor
        // drawing only: what lands keeps the facade it showed while moving (the moving floor uses the pattern anchor of
        // the floor below, see TowerRenderer); a perfect floor stays aligned with the tower as before
        const topAx = prev.ax ?? prev.x0;
        if (r.floor)
            r.floor.ax = r.outcome === 'perfect' ? topAx + (r.floor.x0 - prev.x0) : topAx + (r.floor.x0 - r.droppedX0);
        if (r.debris)
            r.debris.ax = topAx + (r.debris.x0 - r.droppedX0);
        if (r.outcome === 'miss') {
            this.spawnDebris(r.debris, true, prev);
            this.audio.miss();
            this.haptic(45);
            this.kick(7);
            this.fx.flashColor = '255,80,120';
            this.fx.flash = 0.6;
            // the tower takes the hit: damped wobble
            this.swayT = 0;
            this.swayAmp = (r.debris.x0 < prev.x0 ? 1 : -1) * Math.min(1000, 420 + e.height * 20);
            if (this.shieldActive) {
                // Shield: the first fatal error is absorbed automatically
                this.shieldActive = false;
                this.audio.ui('shield');
                this.resumeAfterMiss('BOUCLIER');
                return;
            }
            this.state = 'dying';
            this.stateTimer = 0;
            if (!this.revivedThisRun && this.meta.wallet.bonusCount('bonus.revive') > 0) {
                this.reviveOffer = true;
                this.reviveDeadline = performance.now() + 6000;
                this.metaUi.openRevive(this.meta.wallet.bonusCount('bonus.revive'), 6000);
            }
            this.refreshBonusHud();
            return;
        }
        this.undoneThisFloor = false;
        if (this.perfectStartOpen) {
            if (r.outcome === 'perfect')
                this.perfectStart++;
            else
                this.perfectStartOpen = false;
        }
        const f = r.floor;
        const yRoof = y + H;
        const cx = f.x0 + f.w / 2;
        const style = this.renderer.styleOf(f.index, f.kind);
        // landing: the floor drops its hover gap, hits, kicks the camera and raises dust at the joint
        this.settleIndex = f.index;
        this.settleT = 0;
        this.fx.contact(f.x0, f.w, y, r.outcome === 'perfect' ? '#efe8ff' : '#cbb8ff');
        this.fx.dust(f.x0, f.w, y, D);
        if (r.outcome === 'perfect') {
            const tier = comboTier(r.combo);
            this.kick(2 + tier);
            this.flash(f.index, 0.45 + 0.1 * tier, tier === 4 ? '#e9c47a' : style.accent);
            this.fx.ripple(f.x0, f.w, yRoof, 0, D, tier === 4 ? '#e9c47a' : style.accent, tier >= 2);
            if (tier >= 2)
                this.fx.ripple(f.x0, f.w, yRoof, 0, D, '#ffffff', false);
            this.fx.burst(cx, yRoof, D / 2, 8 + tier * 6, tier === 4 ? '#f6dea6' : style.accent, {
                speed: 3600, up: 2200, life: 0.7, spreadX: f.w * 0.9, size: 2.2,
            });
            if (tier >= 2) {
                // light rising along the tower edges
                for (const ex of [f.x0, f.x0 + f.w]) {
                    this.fx.burst(ex, y, 0, 4 + tier * 2, tier === 4 ? '#f6dea6' : '#e8deff', { speed: 600, up: 5200, life: 0.6, grav: 0, streak: true, size: 1.6 });
                }
            }
            if (tier >= 3)
                this.pulses.push({ age: 0, gold: tier === 4 });
            this.audio.perfect(r.combo);
            this.haptic(tier >= 3 ? 22 : tier === 2 ? 14 : 9);
            this.fx.flashColor = tier === 4 ? '233,196,122' : '190,170,255';
            this.fx.flash = Math.min(0.5, 0.08 + tier * 0.08);
            const mult = r.score.multiplier;
            const sub = r.grew > 0 ? `Combo ×${r.combo} · étage élargi` : r.combo >= 2 ? `Combo ×${r.combo}${mult > 1 ? ` · score ×${mult}` : ''}` : '';
            const title = tier === 4 ? 'LÉGENDAIRE' : tier === 3 ? 'MAÎTRISE' : 'PARFAIT';
            this.fx.popup(title, sub, cx, yRoof, tier === 4 ? '#e9c47a' : style.accent, tier >= 3);
            this.buildFx.spawn(this.meta.data.profile.fxBuild, { x0: f.x0, w: f.w, y: yRoof, depth: D, tier });
            if (r.grew > 0) {
                this.audio.grow();
                this.fx.burst(f.x0, yRoof, D / 2, 8, '#ffffff', { speed: 2500, up: 1200, life: 0.5 });
                this.fx.burst(f.x0 + f.w, yRoof, D / 2, 8, '#ffffff', { speed: 2500, up: 1200, life: 0.5 });
            }
        }
        else {
            this.kick(2.5);
            this.flash(f.index, 0.22, style.accent);
            this.spawnDebris(r.debris, false, prev);
            this.audio.place(r.height, true, r.debris.w / Math.max(1, prev.w));
            const edge = r.debris.x0 < f.x0 ? f.x0 : f.x0 + f.w;
            // sparks along the cut
            this.fx.burst(edge, y + H / 2, D / 2, 12, '#e8deff', { speed: 3000, up: 600, life: 0.4, streak: true, size: 1.8, spreadX: 0 });
            if (r.grade === 'great')
                this.fx.popup('SUPER', '', cx, yRoof, style.accent);
            else if (r.grade === 'good')
                this.fx.popup('BIEN', '', cx, yRoof, style.accent);
        }
        if (r.milestone) {
            this.audio.milestone();
            this.fx.popup(`${r.height} ÉTAGES`, r.score ? `+${r.score.milestone} bonus` : '', cx, yRoof, '#e9c47a', true);
            this.fx.burst(cx, yRoof, D / 2, 34, '#e9c47a', { speed: 5200, up: 2800, life: 1, spreadX: f.w, size: 2.6 });
            this.pulses.push({ age: 0, gold: true });
        }
        if (r.crystal) {
            this.audio.crystal();
            this.fx.popup('+1 DIAMANT', r.combo >= 2 ? `Combo ×${r.combo}` : '', cx, yRoof, '#86d9e6', true);
            this.fx.burst(cx, yRoof, D / 2, 22, '#c9f4fa', { speed: 4400, up: 2400, life: 0.9, size: 2.6 });
        }
        // record broken during the run: one-time celebration at the record line
        if (this.recordAtStart > 0 && !this.recordBeaten && r.height > this.recordAtStart) {
            this.recordBeaten = true;
            this.celebrateRecord(f.x0, f.w, (this.recordAtStart + 1) * H);
        }
        this.ui.updateHud(e.score, e.height, e.combo, e.crystals, this.recordAtStart, this.recordBeaten);
        this.constructionUi.updateHud(e.height, e.perfects, e.top.w / e.cfg.baseWidth);
        this.refreshBonusHud();
        this.updateCameraTarget();
        this.audio.setProgress(e.height, e.combo);
        if (this.level && this.mode.onDrop(e, r))
            this.levelCleared();
    }
    /** Construction: target height reached — the run stops on a celebration, then the result screen. */
    levelCleared() {
        const e = this.engine;
        const H = e.cfg.floorHeight;
        const D = e.cfg.depth;
        e.moving = null;
        e.state = 'over';
        this.state = 'cleared';
        this.stateTimer = 0;
        const top = e.top;
        const cx = top.x0 + top.w / 2;
        const y = (top.index + 1) * H;
        // same sting as before; it fades out when the stars' victory cue starts on the result screen
        this.audio.clearedSting();
        this.haptic(30);
        this.fx.flashColor = '255,214,130';
        this.fx.flash = 0.6;
        this.pulses.push({ age: 0, gold: true });
        this.fx.popup('OBJECTIF ATTEINT', `${e.height} étages`, cx, y, '#e9c47a', true);
        this.fx.burst(cx, y, D / 2, 60, '#f6dea6', { speed: 6200, up: 4200, life: 1.3, spreadX: top.w, size: 2.8 });
        this.fx.burst(cx, y, D / 2, 30, '#7ff6ff', { speed: 4200, up: 5200, life: 1.1, spreadX: top.w, size: 2.2 });
        for (const ex of [top.x0, top.x0 + top.w])
            this.fx.burst(ex, 0, 0, 16, '#f6dea6', { speed: 500, up: 9000, life: 0.9, grav: 0, streak: true, size: 1.8 });
        this.refreshBonusHud();
    }
    celebrateRecord(x0, w, y) {
        const D = this.engine.cfg.depth;
        this.audio.record();
        this.haptic(30);
        this.fx.ripple(x0, w, y, 0, D, '#e9c47a', true);
        this.fx.ripple(x0 - 600, w + 1200, y, -600, D + 1200, '#fff0c8', true);
        this.fx.burst(x0 + w / 2, y, D / 2, 60, '#e9c47a', { speed: 7000, up: 3500, life: 1.3, spreadX: w * 1.4, size: 2.8 });
        this.fx.flashColor = '233,196,122';
        this.fx.flash = 0.7;
        this.pulses.push({ age: 0, gold: true });
        this.fx.popup('NOUVEAU RECORD', 'Continuez !', x0 + w / 2, y + this.engine.cfg.floorHeight, '#e9c47a', true);
        winEffect(this.meta.data.profile.fxWin, this.fx, { x0, w, y, depth: D, tier: 4 }, (ms, fn) => this.later.push({ at: performance.now() + ms, fn }));
    }
    kick(px) {
        this.kickV += px * 30;
    }
    flash(index, v, color) {
        this.flashMap.set(index, { v, color });
    }
    spawnDebris(p, whole, support) {
        const e = this.engine;
        const H = e.cfg.floorHeight;
        const y0 = (e.floors.length - (whole ? 0 : 1)) * H;
        const leftSide = p.x0 + p.w / 2 < support.x0 + support.w / 2;
        const dir = (leftSide ? -1 : 1);
        let d;
        if (whole) {
            // nothing underneath: it simply falls, tumbling slightly away from the tower
            d = {
                index: p.index, kind: p.kind, x0: p.x0, w: p.w, y0, ax: p.ax,
                px: p.x0 + p.w / 2, py: y0 + H / 2, phase: 'free', dir,
                ox: 0, oy: 0, vx: dir * 380, vy: -150, angle: 0, av: dir * 0.9, age: 0,
            };
        }
        else {
            // the overhang tips over the supporting edge before falling
            const edge = dir > 0 ? support.x0 + support.w : support.x0;
            d = {
                index: p.index, kind: p.kind, x0: p.x0, w: p.w, y0, ax: p.ax,
                px: edge, py: y0, phase: 'pivot', dir,
                ox: 0, oy: 0, vx: 0, vy: 0, angle: 0, av: dir * 0.5, age: 0,
            };
        }
        // destruction skin: follows the piece, then the piece vanishes into the burst (purely visual)
        const fxi = this.breakFx.spawn(this.meta.data.profile.fxBreak, {
            x: p.x0 + p.w / 2, y: y0 + H / 2, z: e.cfg.depth / 2, w: p.w, h: H, depth: e.cfg.depth, dir, big: whole, tag: p.index,
            solid: { x0: support.x0, x1: support.x0 + support.w, top: whole ? y0 : y0 + H },
        });
        if (fxi) {
            d.fxi = fxi;
            d.vanish = fxi.pop;
        }
        this.debris.push(d);
        if (this.debris.length > 12)
            this.debris.shift();
    }
    /** world centre of a falling piece (it rotates around its pivot, see TowerRenderer.drawDebris) */
    debrisCentre(d) {
        const H = this.engine.cfg.floorHeight;
        const rx = d.x0 + d.w / 2 - d.px, ry = d.y0 + H / 2 - d.py;
        const cs = Math.cos(d.angle), sn = Math.sin(d.angle);
        return [d.px + rx * cs + ry * sn + d.ox, d.py - rx * sn + ry * cs + d.oy];
    }
    stepDebris(dt) {
        const H = this.engine.cfg.floorHeight;
        const G = 6500; // world units / s² (a floor is ~3.5 m: this is close to real gravity)
        for (const d of this.debris) {
            d.age += dt;
            if (d.phase === 'pivot') {
                // rigid slab tipping over an edge: alpha = 1.5 g w cos(theta) / (w² + H²)
                const th = Math.abs(d.angle);
                const alpha = Math.max(2.2, (1.5 * G * d.w * Math.cos(th)) / (d.w * d.w + H * H));
                d.av += d.dir * alpha * dt;
                d.angle += d.av * dt;
                if (Math.abs(d.angle) > 0.6 || d.age > 0.9) {
                    d.phase = 'free';
                    const v = Math.abs(d.av) * (d.w * 0.5 + H * 0.3);
                    d.vx = d.dir * v * 0.75;
                    d.vy = -v * 0.35;
                }
            }
            else {
                d.vy -= G * dt;
                d.vx *= 1 - 0.15 * dt;
                d.ox += d.vx * dt;
                d.oy += d.vy * dt;
                d.angle += d.av * dt;
                // the landing deck is solid: debris lands, bounces once and comes to rest
                const deck = this.engine.cfg.baseWidth * 1.05;
                const x = d.px + d.ox;
                if (d.py + d.oy - H * 0.25 < 0 && Math.abs(x) < deck && d.vy < 0) {
                    d.oy = H * 0.25 - d.py;
                    if (Math.abs(d.vy) > 900) {
                        this.fx.dust(x - 300, 600, 0, this.engine.cfg.depth);
                        this.audio.thud(Math.min(1, Math.abs(d.vy) / 6000));
                    }
                    d.vy = -d.vy * 0.22;
                    d.vx *= 0.45;
                    d.av *= 0.35;
                    // settle flat
                    const flat = Math.round(d.angle / Math.PI) * Math.PI;
                    d.angle += (flat - d.angle) * 0.6;
                    if (Math.abs(d.vy) < 300) {
                        d.vy = 0;
                        d.av = 0;
                        d.vx *= 0.5;
                    }
                }
            }
        }
        for (const d of this.debris) {
            if (!d.fxi)
                continue;
            const [x, y] = this.debrisCentre(d);
            this.breakFx.track(d.fxi, x, y);
            if (d.age >= d.vanish && d.fxi.id === 'fxx.shatter')
                this.audio.shatter();
        }
        // a piece with a destruction skin vanishes into its burst
        this.debris = this.debris.filter((d) => d.age < 3.2 && d.oy > -H * 6 && !(d.vanish !== undefined && d.age >= d.vanish));
    }
    /* ================================================================ camera */
    updateCameraTarget() {
        const e = this.engine;
        const H = e.cfg.floorHeight;
        const roofY = e.floors.length * H; // top of the highest placed floor
        if (this.state === 'over' || this.state === 'dying' || (this.state === 'cleared' && this.stateTimer > 0.7)) {
            // frame the whole tower in the top part of the screen (card below)
            const towerH = roofY + H * 1.2;
            const region = this.state === 'over' ? this.H * 0.36 : this.H * 0.5;
            const s = Math.min(this.s0Base, region / towerH);
            this.s0Target = s;
            const baseSy = this.state === 'over' ? this.H * 0.46 : this.H * 0.72;
            this.camYTarget = 0 + (baseSy - this.H * VP_Y) / s;
            this.camXTarget = 0;
            return;
        }
        this.s0Target = this.s0Base;
        const frac = this.state === 'home' ? HOME_TOP_Y : TOP_Y;
        this.camYTarget = roofY + (this.H * frac - this.H * VP_Y) / this.s0Base;
        const top = e.top;
        this.camXTarget = this.state === 'home' ? 0 : (top.x0 + top.w / 2) * 0.6;
    }
    snapCamera() {
        this.updateCameraTarget();
        this.proj.s0 = this.s0Target;
        this.proj.camY = this.camYTarget;
        this.proj.camX = this.camXTarget;
    }
    update(dt) {
        if (this.rewindFx) {
            this.rewindFx.t += dt;
            if (this.rewindFx.t > (this.rewindFx.floors.length - 1) * REWIND_STAGGER + REWIND_EACH)
                this.rewindFx = null;
        }
        // state transitions
        if (this.state === 'dying' && this.reviveOffer && performance.now() > this.reviveDeadline)
            this.declineRevive();
        if (this.state === 'cleared') {
            this.stateTimer += dt;
            if (this.stateTimer > 0.7)
                this.updateCameraTarget();
            if (this.stateTimer > 1.9)
                this.finishRun();
        }
        if (this.state === 'dying' && !this.reviveOffer) {
            this.stateTimer += dt;
            // let the player see the fall before the camera pulls back
            if (this.stateTimer > 0.5)
                this.updateCameraTarget();
            if (this.stateTimer > 1.45)
                this.finishRun();
        }
        // camera easing
        const k = 1 - Math.exp(-dt * (this.state === 'dying' || this.state === 'over' ? 3.2 : 7));
        this.proj.camY += (this.camYTarget - this.proj.camY) * k;
        this.proj.s0 += (this.s0Target - this.proj.s0) * k;
        this.proj.camX += (this.camXTarget - this.proj.camX) * (1 - Math.exp(-dt * 2.5));
        if (this.later.length) {
            const now = performance.now();
            const due = this.later.filter((l) => l.at <= now);
            this.later = this.later.filter((l) => l.at > now);
            for (const l of due)
                l.fn();
        }
        if (this.state !== 'paused') {
            this.stepDebris(dt);
            this.stepFeel(dt);
        }
        if (this.state !== 'paused') {
            this.fx.update(dt);
            this.buildFx.update(dt);
            this.breakFx.update(dt);
        }
        this.world.update(this.state === 'paused' ? 0 : dt, this.view());
    }
    view() {
        const e = this.engine;
        return { altitude: Math.max(0, this.proj.camY - this.camYTarget0()), towerTop: e.floors.length * e.cfg.floorHeight, proj: this.proj };
    }
    stepFeel(dt) {
        const H = this.engine.cfg.floorHeight;
        for (const [i, f] of this.flashMap) {
            f.v -= dt * 1.5;
            if (f.v <= 0)
                this.flashMap.delete(i);
        }
        this.settleT += dt;
        // camera kick: critically-damped-ish spring
        this.kickV += (-260 * this.kickY - 24 * this.kickV) * dt;
        this.kickY += this.kickV * dt;
        this.swayT += dt;
        for (const p of this.pulses)
            p.age += dt;
        this.pulses = this.pulses.filter((p) => p.age < 1.6);
        const LAND = 0.075;
        this.anim.hover = HOVER * H;
        this.anim.settleIndex = this.settleIndex;
        const k = Math.min(1, this.settleT / LAND);
        this.anim.settleOffset = this.settleT < LAND ? HOVER * H * (1 - k * k) : 0;
    }
    highlightOf(index) {
        let v = this.flashMap.get(index)?.v ?? 0;
        if (this.pulses.length) {
            const top = this.engine.top.index;
            for (const p of this.pulses) {
                const front = p.age * 26; // floors per second travelling down the tower
                const d = top - index - front;
                v += 0.4 * Math.exp(-(d * d) / 3) * (1 - p.age / 1.6);
            }
        }
        return v;
    }
    highlightColorOf(index) {
        const f = this.flashMap.get(index);
        if (f && f.v > 0.05)
            return f.color;
        return this.pulses.some((p) => p.gold) ? '#e9c47a' : '#b8a2ff';
    }
    swayOf(i, n) {
        if (this.swayT > 2.5 || this.swayAmp === 0)
            return 0;
        const s = this.swayAmp * Math.exp(-this.swayT * 2.2) * Math.sin(this.swayT * Math.PI * 2 * 1.6);
        const k = n > 1 ? i / (n - 1) : 0;
        return s * k * k;
    }
    /** camera altitude when standing on the ground (home framing) */
    camYTarget0() {
        return this.engine.cfg.floorHeight + (this.H * HOME_TOP_Y - this.H * VP_Y) / this.s0Base;
    }
    /** Gold ghost line at the record height, visible until it is beaten. */
    drawRecordLine(c) {
        if (this.state !== 'playing' && this.state !== 'paused')
            return;
        if (this.recordAtStart <= 0 || this.recordBeaten)
            return;
        const cf = this.engine.cfg;
        const p = this.proj;
        const y = (this.recordAtStart + 1) * cf.floorHeight;
        const sy = p.sy(y, 0);
        if (sy < -20 || sy > this.H + 20)
            return;
        const x0 = -cf.baseWidth * 0.95, x1 = cf.baseWidth * 0.95;
        const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 380);
        c.save();
        c.setLineDash([6, 5]);
        c.lineWidth = 1.2;
        c.strokeStyle = `rgba(233,196,122,${0.22 * pulse})`;
        c.beginPath();
        c.moveTo(p.sx(x0, cf.depth), p.sy(y, cf.depth));
        c.lineTo(p.sx(x1, cf.depth), p.sy(y, cf.depth));
        c.stroke();
        c.strokeStyle = `rgba(233,196,122,${0.75 * pulse})`;
        c.beginPath();
        c.moveTo(p.sx(x0, 0), sy);
        c.lineTo(p.sx(x1, 0), sy);
        c.stroke();
        c.setLineDash([]);
        c.font = '700 10px Oxanium, system-ui, sans-serif';
        c.textBaseline = 'bottom';
        c.fillStyle = `rgba(246,222,166,${0.9 * pulse})`;
        c.fillText(`RECORD · ${this.recordAtStart}`, p.sx(x0, 0) + 2, sy - 3);
        c.restore();
    }
    /** Construction: the target height, as a holographic blueprint frame floating above the tower. */
    drawGoalLine(c) {
        const lvl = this.level;
        if (!lvl || (this.state !== 'playing' && this.state !== 'paused' && this.state !== 'dying'))
            return;
        const cf = this.engine.cfg;
        const p = this.proj;
        const y = (lvl.target + 1) * cf.floorHeight;
        const sy = p.sy(y, 0);
        if (sy < -40 || sy > this.H + 20)
            return;
        const left = lvl.target - this.engine.height;
        const near = left <= 3 ? 1 : 0;
        const pulse = 0.6 + 0.4 * Math.sin(performance.now() / (near ? 160 : 420));
        const x0 = -cf.baseWidth * 0.62, x1 = cf.baseWidth * 0.62, D = cf.depth;
        c.save();
        // blueprint frame of the roof to reach (front edge, back edge, sides)
        c.lineWidth = 1.4;
        c.setLineDash([7, 5]);
        c.strokeStyle = `rgba(127,246,255,${(0.45 + 0.35 * near) * pulse})`;
        c.beginPath();
        c.moveTo(p.sx(x0, 0), p.sy(y, 0));
        c.lineTo(p.sx(x1, 0), p.sy(y, 0));
        c.lineTo(p.sx(x1, D), p.sy(y, D));
        c.lineTo(p.sx(x0, D), p.sy(y, D));
        c.closePath();
        c.stroke();
        c.setLineDash([]);
        const g = c.createLinearGradient(0, sy - 26, 0, sy);
        g.addColorStop(0, 'rgba(127,246,255,0)');
        g.addColorStop(1, `rgba(127,246,255,${0.16 * pulse})`);
        c.fillStyle = g;
        c.fillRect(p.sx(x0, 0), sy - 26, p.sx(x1, 0) - p.sx(x0, 0), 26);
        // flag + label
        const fx = p.sx(x1, 0) + 4;
        c.fillStyle = `rgba(255,198,79,${0.9 * pulse + 0.1})`;
        c.beginPath();
        c.moveTo(fx, sy);
        c.lineTo(fx, sy - 22);
        c.lineTo(fx + 14, sy - 17);
        c.lineTo(fx, sy - 12);
        c.fill();
        c.font = '700 10px Outfit, system-ui, sans-serif';
        c.textBaseline = 'bottom';
        c.fillStyle = `rgba(200,250,255,${0.95 * pulse})`;
        c.fillText(left > 0 ? `OBJECTIF · ${lvl.target}` : 'OBJECTIF', p.sx(x0, 0) + 2, sy - 4);
        c.restore();
    }
    render() {
        const c = this.ctx;
        const p = this.proj;
        // ---- decor layer (its own canvas, composited by the browser)
        const view0 = this.view();
        this.bgAge += this.lastDt;
        const altPx = view0.altitude * p.s0;
        const rate = this.quality === 2 ? 1 / 24 : 1 / 20;
        if (this.bgAge >= rate || Math.abs(altPx - this.bgAlt) > 0.4 || p.s0 !== this.bgS0) {
            this.bgAge = 0;
            this.bgAlt = altPx;
            this.bgS0 = p.s0;
            this.bgCtx.setTransform(this.bgDpr, 0, 0, this.bgDpr, 0, 0);
            this.world.drawBackground(this.bgCtx, view0);
        }
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, this.canvas.width, this.canvas.height);
        c.setTransform(this.dpr, 0, 0, this.dpr, -this.colX * this.dpr, 0);
        const sh = this.fx.shake;
        if (sh > 0) {
            const a = sh * sh * 7;
            c.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
        }
        const view = this.view();
        p.vpY = this.H * VP_Y + this.kickY;
        this.world.drawGround(c, view, this.engine.cfg.baseWidth, this.engine.cfg.depth);
        const e = this.engine;
        const mx = e.moving ? e.movingX0At(this.state === 'playing' || this.state === 'paused' ? this.gameTime : 0) : 0;
        this.buildFx.draw(c, p, 'back');
        this.breakFx.draw(c, p, 'back');
        this.renderer.drawTower(c, p, e.floors, this.state === 'playing' || this.state === 'paused' ? e.moving : null, mx, this.H, this.anim);
        if (this.rewindFx) {
            // Second Life: the floors taken off rise and fade away one after the other, top first (a rewind)
            const H = e.cfg.floorHeight, rf = this.rewindFx;
            for (let i = rf.floors.length - 1; i >= 0; i--) {
                const f = rf.floors[i];
                const k = Math.min(1, Math.max(0, (rf.t - i * REWIND_STAGGER) / REWIND_EACH));
                if (k >= 1)
                    continue;
                this.renderer.drawGhost(c, p, { index: f.index, kind: f.kind, x0: f.x0, w: f.w, y0: f.index * H + k * k * H * 1.4, ax: f.ax }, 1 - k * k, 0.25 + 0.5 * k);
            }
        }
        this.drawRecordLine(c);
        this.drawGoalLine(c);
        for (const d of this.debris)
            this.renderer.drawDebris(c, p, d);
        this.fx.draw(c, p);
        this.buildFx.draw(c, p, 'front');
        this.breakFx.draw(c, p, 'front');
        this.world.drawForeground(c, view);
        {
            const cf = this.engine.cfg;
            const roof = this.engine.floors.length * cf.floorHeight;
            this.fx.lift = p.sy(roof, 0) - p.sy(roof + cf.floorHeight, cf.depth) + 6;
        }
        this.fx.drawPopups(c, p);
        // full-screen flash is a CSS layer: no extra canvas fill
        const fl = this.fx.flash;
        if (fl > 0.002 || this.flashEl.style.opacity !== '0') {
            this.flashEl.style.background = `rgb(${this.fx.flashColor})`;
            this.flashEl.style.opacity = String(Math.max(0, fl * 0.22).toFixed(3));
        }
    }
    /* ================================================================ end of run */
    finishRun() {
        const cleared = this.state === 'cleared';
        this.state = 'over';
        const e = this.engine;
        const level = this.level;
        const s = this.mode.summary(e);
        const reward = this.mode.reward(s);
        let out;
        try {
            out = this.meta.onRunEnd({
                world: this.world.id, mode: this.mode.id, score: s.score, height: s.height, perfects: s.perfects,
                bestCombo: s.bestCombo, crystals: s.crystals, perfectStart: this.perfectStart, seconds: this.playTime,
                payout: {
                    coins: Math.round((reward.currencies[CIds.COIN] ?? 0) * (this.boostActive ? 1.5 : 1)),
                    crystals: reward.currencies[CIds.CRYSTAL] ?? 0,
                },
                bonusesUsed: this.bonusesUsed,
                ...(level ? { construction: { levelId: level.id, topWidth: cleared ? e.top.w : 0, baseWidth: e.cfg.baseWidth } } : {}),
            });
        }
        catch (err) {
            // never lose the end screen because of a meta error; the run is still shown
            console.error('run end bookkeeping failed', err);
            this.ui.show('over');
            return;
        }
        if (level) {
            // Construction: its own result screen (stars, building, rewards); the Infinite end screen is not used
            if (!cleared)
                this.audio.over();
            this.audio.setMode('over');
            // victory: 1★ / 2★ / 3★ cue, synchronized with the stars animation (stars are only read, never computed here)
            const runStars = cleared ? (out.construction?.stars ?? 0) : 0;
            const win = runStars > 0;
            const lw = levelById(level.id)?.city.world ?? '';
            const celebrationMs = win ? Math.round(this.audio.victoryDuration(runStars, lw) * 1000) : 0;
            const audioLatency = win ? this.audio.victoryLatency() : 0;
            this.constructionUi.showResult({
                levelId: level.id, cleared: cleared && (out.construction?.stars ?? 0) > 0, height: s.height, perfects: s.perfects,
                widthPct: Math.round((e.top.w / e.cfg.baseWidth) * 100), coins: out.grant.coins, crystals: out.grant.crystals, xp: out.grant.xp,
                outcome: out.construction, celebrationMs, audioLatency,
            });
            if (win)
                this.audio.victory(runStars, lw);
            // achievements / level-up toasts wait for the stars animation
            window.setTimeout(() => this.metaUi.overSummary(out), 1700);
            this.updateCameraTarget();
            return;
        }
        const newRecord = out.scoreRecord || out.heightRecord;
        this.audio.setMode('over');
        // a record already celebrated during the run is not repeated; otherwise record fanfare or soft sting
        if (newRecord && !this.recordBeaten)
            this.audio.record();
        else if (!newRecord)
            this.audio.over();
        this.ui.setOver({
            score: s.score, height: s.height, perfects: s.perfects, bestCombo: s.bestCombo,
            coins: out.grant.coins, crystals: out.grant.crystals,
            xp: out.grant.xp, level: out.level.level, levelProgress: out.level.progress, levelsGained: out.levelsReached.length,
            newRecord, boosted: this.boostActive, best: this.meta.best(RecordIds.BEST_SCORE),
        });
        this.metaUi.overSummary(out);
        this.ui.show('over');
        this.updateCameraTarget();
    }
    /* ================================================================ perf */
    monitor(rawDt, dt) {
        this.frameTimes.push(rawDt);
        if (this.frameTimes.length > 120)
            this.frameTimes.shift();
        this.fpsTimer += dt;
        if (this.fpsTimer >= 0.5) {
            this.fpsTimer = 0;
            const ft = this.frameTimes.slice(-60);
            const avg = ft.reduce((a, b) => a + b, 0) / Math.max(1, ft.length);
            this.fps = 1000 / avg;
            const worst = Math.max(...ft);
            this.ui.setFps(`${this.fps.toFixed(0)} FPS · max ${worst.toFixed(0)} ms · Q${this.quality}`);
            // adaptive quality: only while playing, after warm-up, at most twice
            if (this.state === 'playing' && this.playTime > 3 && this.downgrades < 2 && this.frameTimes.length >= 120) {
                const avg120 = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
                if (avg120 > 21) {
                    this.downgrades++;
                    this.frameTimes.length = 0;
                    this.setQuality(Math.max(0, this.quality - 1));
                }
            }
        }
    }
    /* ================================================================ studio intro host (src/main.ts) */
    /** the studio intro covers the screen: the loop skips its work (as for a hidden page), and resumes on the next
     *  frame with a normal frame time (lastFrame keeps following the clock while paused) */
    setRenderPaused(paused) {
        this.renderPaused = paused;
    }
    /** the player's music and effects volume settings (slider positions 0..1), read only */
    introVolumes() {
        const st = this.save.data.settings;
        return { music: st.musicVolume, sfx: st.sfxVolume };
    }
    /** the page's one AudioContext, shared with the studio intro (unlocked by the same gesture) */
    audioContext() {
        return this.audio.context();
    }
    /** while the studio intro plays, the game's sounds wait; released, they start at once (no extra tap) */
    holdAudio(on) {
        this.audio.hold(on);
    }
    /* ================================================================ PWA host (read-only state + save flush) */
    /** Settings › Ma partie: export to a file, import from a file (src/save/transfer.ts) */
    bindTransfer() {
        const ui = this.ui;
        const $ = (id) => document.getElementById(id);
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const hint = document.getElementById('silent-hint');
        if (hint)
            hint.hidden = !ios;
        const status = (t, error = false) => {
            const s = $('transfer-status');
            s.textContent = t;
            s.hidden = !t;
            s.classList.toggle('is-error', error);
        };
        const confirmBox = $('import-confirm');
        let pending = null;
        ui.on('btn-export', async () => {
            try {
                this.save.flush();
                const photo = await loadPhoto().catch(() => null);
                const { name, json } = await buildExport(this.save.data, photo, BUILD.version);
                const file = new File([json], name, { type: 'application/json' });
                const nav = navigator;
                // phones: the share sheet (Save to Files, iCloud Drive, Google Drive, AirDrop…); else a download
                if (nav.canShare?.({ files: [file] })) {
                    try {
                        await navigator.share({ files: [file], title: 'Partie STACK NOVA' });
                        status('Partie exportée.');
                        return;
                    }
                    catch (e) {
                        if (e?.name === 'AbortError') {
                            status('');
                            return;
                        }
                    }
                }
                const url = URL.createObjectURL(file);
                const a = document.createElement('a');
                a.href = url;
                a.download = name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
                status(`Partie exportée : ${name}`);
            }
            catch {
                status('L’export a échoué. Réessayez.', true);
            }
        });
        ui.on('btn-import', () => { status(''); confirmBox.hidden = true; pending = null; $('import-file').click(); });
        $('import-file').addEventListener('change', async (e) => {
            const input = e.target;
            const f = input.files?.[0];
            input.value = '';
            if (!f)
                return;
            let r;
            try {
                r = await parseImport(await f.text());
            }
            catch {
                r = { ok: false, reason: 'Ce fichier n’a pas pu être lu.' };
            }
            if (!r.ok) {
                status(r.reason, true);
                return;
            }
            pending = { save: r.save, photo: r.photo };
            const s = r.summary;
            const when = s.exportedAt ? new Date(s.exportedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'date inconnue';
            const n = (v) => v.toLocaleString('fr-FR');
            $('import-summary').textContent = `Partie exportée le ${when}${s.gameVersion ? ` (version ${s.gameVersion})` : ''} : niveau ${s.level}, ${n(s.coins)} pièces, ${n(s.crystals)} diamants, ${s.stars} étoiles en Carrière, ${s.achievements} succès${s.hasPhoto ? ', photo de profil' : ''}.`;
            confirmBox.hidden = false;
            $('btn-import-no').focus();
        });
        ui.on('btn-import-no', () => { pending = null; confirmBox.hidden = true; status(''); });
        ui.on('btn-import-yes', async () => {
            const p = pending;
            pending = null;
            confirmBox.hidden = true;
            if (!p)
                return;
            if (this.isRunActive()) {
                status('Terminez la partie en cours avant d’importer.', true);
                return;
            }
            try {
                if (p.photo)
                    await savePhoto(p.photo);
            }
            catch { /* the game itself is what matters */ }
            this.save.replaceAll(p.save);
            status('Partie importée. Redémarrage du jeu…');
            // a restart reads everything again from the imported save (cities, inventory, profile); no intro this time
            try {
                sessionStorage.setItem(IMPORT_RESTART_KEY, '1');
            }
            catch { /* the intro will simply play */ }
            setTimeout(() => location.reload(), 700);
        });
    }
    /** a run is being played or paused: an app update must wait */
    isRunActive() {
        return this.state === 'playing' || this.state === 'paused' || this.state === 'dying' || this.state === 'cleared';
    }
    /** write the save now (before an update reload) */
    persistNow() {
        this.save.flush();
    }
    /* ================================================================ test hooks */
    debugInfo() {
        const e = this.engine;
        return {
            state: this.state, gameTime: this.gameTime, height: e.height, score: e.score, combo: e.combo,
            bestCombo: e.bestCombo, perfects: e.perfects, quality: this.quality, fps: this.fps,
            viewport: [this.W, this.H, this.dpr], s0: this.proj.s0,
            top: e.top, moving: e.moving ? { ...e.moving, x0: e.movingX0At(this.gameTime) } : null,
            audio: this.audio.debug(),
        };
    }
    /** ms of game time until the next perfect alignment (for automated tests). */
    msToPerfect() {
        const e = this.engine;
        if (!e.moving)
            return -1;
        return e.nextPerfectTime(this.gameTime + 1) - this.gameTime;
    }
    /** performance.now() at which a tap lands `offsetMs` after the next perfect alignment. */
    realTimeOfNextPerfect(offsetMs = 0) {
        const e = this.engine;
        if (!e.moving)
            return -1;
        return this.lastFrame + (e.nextPerfectTime(this.gameTime + 1) - this.gameTime) + offsetMs;
    }
    forceQuality(q) {
        this.downgrades = 2;
        this.setQuality(q);
    }
}
