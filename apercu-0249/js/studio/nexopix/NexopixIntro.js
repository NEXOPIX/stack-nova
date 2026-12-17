/**
 * NEXOPIX — studio intro, reusable in any web game of the studio. No dependency on the game.
 *
 *   import { playIntro } from './studio/nexopix/NexopixIntro.js';
 *   const result = await playIntro({ assetsBase: 'studio/nexopix/' });   // 'done' | 'skipped' | 'failed'
 *
 * - shows a night-blue screen "Touchez pour commencer" (the tap is needed for sound on mobile), then the intro
 *   (about 3.55 s), synchronised on the audio clock. It cannot be skipped: the first tap only starts it and allows
 *   the sound; taps and keys during the animation are swallowed (they never reach the game);
 *   if the app goes to the background, the intro pauses and resumes at the same instant;
 * - plays once per launch; never blocks: missing files, refused sound or a hidden page end it cleanly;
 * - writes nothing anywhere (no storage).
 */
import { DURATION, TIMELINE } from './timeline.js';
import { IntroRenderer } from './renderer.js';
import { IntroAudio } from './audio.js';
const CSS = (fontUrl) => `
@font-face { font-family: 'NexopixUI'; src: url('${fontUrl}') format('woff'); font-weight: 100 900; font-display: swap; }
.nxi { position: fixed; top: 0; left: 0; right: 0; height: var(--app-h, 100%); z-index: 2147483000; overflow: hidden; touch-action: none;
  /* start screen = frame 01: night blue and its soft central glow (same as the first frame of the intro) */
  background: radial-gradient(circle max(62vw, 62vh) at 50% 47%, rgba(38, 44, 140, 0.2) 0%, rgba(20, 22, 90, 0.08) 55%, rgba(1, 1, 27, 0) 100%), #01011b;
  -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; cursor: pointer; }
.nxi canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; visibility: hidden; }
.nxi.is-playing canvas { visibility: visible; }
.nxi-gate { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column;
  align-items: center; gap: 22px; pointer-events: none; font-family: 'NexopixUI', 'Montserrat', system-ui, sans-serif; }
.nxi-px { position: relative; width: 34px; height: 30px; }
.nxi-px i { position: absolute; width: 8px; height: 8px; }
.nxi-px i:nth-child(1) { left: 0; top: 10px; background: #a99cff; box-shadow: 0 0 10px #8f6bff; }
.nxi-px i:nth-child(2) { left: 13px; top: 0; background: #c25cff; box-shadow: 0 0 10px #b347ff; }
.nxi-px i:nth-child(3) { left: 24px; top: 16px; background: #36e3ff; box-shadow: 0 0 10px #22c8ff; }
.nxi-tap { display: flex; align-items: center; gap: 14px; color: rgba(228, 230, 255, 0.9); font-size: 12px; font-weight: 600;
  letter-spacing: 0.34em; text-transform: uppercase; white-space: nowrap; padding-left: 0.34em; }
.nxi-tap::before, .nxi-tap::after { content: ''; width: 26px; height: 2px; background: linear-gradient(90deg, #8e3fff, #b14dff); border-radius: 2px; opacity: 0.85; }
.nxi-silent { position: absolute; left: 0; right: 0; bottom: max(18px, calc(env(safe-area-inset-bottom) + 10px)); text-align: center;
  color: rgba(206, 210, 255, 0.5); font: 500 11px/1.4 'NexopixUI', 'Montserrat', system-ui, sans-serif; letter-spacing: 0.04em; pointer-events: none; padding: 0 20px; }
.nxi.is-playing .nxi-silent { display: none; }
.nxi.is-playing .nxi-gate { display: none; }
@media (max-height: 420px) { .nxi-gate { gap: 14px; } }
@media (max-width: 400px) { .nxi-tap { font-size: 11px; letter-spacing: 0.22em; padding-left: 0.22em; gap: 10px; } .nxi-tap::before, .nxi-tap::after { width: 18px; } }
`;
function loadImage(src) {
    return new Promise((res, rej) => {
        const i = new Image();
        i.decoding = 'async';
        // low priority: the game's own files load first (the intro is only needed after the tap)
        i.fetchPriority = 'low';
        i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => res(i));
        i.onerror = () => rej(new Error(src));
        i.src = src;
    });
}
/** the visual stage of the intro: used by playIntro, and by the preview tools to render any instant */
export class IntroStage {
    constructor(base, root, labels = {}, maxDpr = 2, fontUrl = base + 'fonts/montserrat-var-latin.woff') {
        this.base = base;
        this.maxDpr = maxDpr;
        this.readyP = null;
        this.renderer = null;
        this.w = 0;
        this.h = 0;
        this.style = document.createElement('style');
        this.style.textContent = CSS(fontUrl);
        document.head.appendChild(this.style);
        this.el = document.createElement('div');
        this.el.className = 'nxi';
        this.el.setAttribute('role', 'img');
        this.el.setAttribute('aria-label', labels.aria ?? 'NEXOPIX, studio de jeux indépendant');
        this.canvas = document.createElement('canvas');
        this.gateEl = document.createElement('div');
        this.gateEl.className = 'nxi-gate';
        const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
        this.gateEl.innerHTML = `<div class="nxi-px" aria-hidden="true"><i></i><i></i><i></i></div><div class="nxi-tap"></div>`;
        this.gateEl.querySelector('.nxi-tap').textContent = touch ? (labels.tap ?? 'Touchez pour commencer') : (labels.click ?? 'Cliquez pour commencer');
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        this.silentEl = ios ? document.createElement('div') : null;
        if (this.silentEl) {
            this.silentEl.className = 'nxi-silent';
            this.silentEl.textContent = labels.silent ?? 'Pas de son ? Vérifiez que l’iPhone n’est pas en mode silencieux.';
        }
        this.el.append(this.canvas, this.gateEl, ...(this.silentEl ? [this.silentEl] : []));
        root.appendChild(this.el);
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        this.resize();
        this.manifest = fetch(base + 'intro.json', { priority: 'low' }).then((r) => r.json());
        this.loaded = this.manifest.then(async (m) => {
            const names = Object.keys(m.layers);
            const [imgs, fin] = await Promise.all([Promise.all(names.map((n) => loadImage(base + m.layers[n].file))), loadImage(base + m.final.file)]);
            const map = {};
            names.forEach((n, i) => (map[n] = imgs[i]));
            return { m, map, fin };
        });
        this.loaded.catch(() => { });
    }
    /** prepares the drawing (derived pictures): done after the tap, so nothing heavy runs while the game starts */
    prepare() {
        return (this.readyP ?? (this.readyP = this.loaded.then(({ m, map, fin }) => (this.renderer = new IntroRenderer(m, map, fin)))));
    }
    resize() {
        const dpr = Math.min(this.maxDpr, window.devicePixelRatio || 1);
        this.w = this.el.clientWidth || innerWidth;
        this.h = this.el.clientHeight || innerHeight;
        this.canvas.width = Math.round(this.w * dpr);
        this.canvas.height = Math.round(this.h * dpr);
        this.ctx.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, 0, 0);
    }
    /** start screen at time t (seconds): the three pixels pulse one after the other, the text breathes
     *  (only two style changes per frame: nothing is drawn while the game starts below) */
    renderGate(t) {
        const tap = this.gateEl.querySelector('.nxi-tap');
        tap.style.opacity = String(0.62 + 0.38 * (0.5 - 0.5 * Math.cos((t / 2.2) * Math.PI * 2)));
        this.gateEl.querySelectorAll('.nxi-px i').forEach((p, i) => {
            const k = 0.5 - 0.5 * Math.cos(((t - i * 0.25) / 1.5) * Math.PI * 2);
            p.style.opacity = String(0.45 + 0.55 * k);
        });
    }
    /** intro at time t; returns the opacity of the intro layer (fades out at the end) */
    renderIntro(t, reducedMotion = false) {
        if (!this.renderer)
            return 1;
        this.el.classList.add('is-playing');
        const op = this.renderer.draw(this.ctx, this.w, this.h, t, reducedMotion);
        this.el.style.opacity = String(op);
        return op;
    }
    destroy() {
        this.el.remove();
        this.style.remove();
    }
}
let played = false;
/** Plays the intro once per launch. Resolves when the game can be shown. */
export function playIntro(opts) {
    if (played || opts.enabled === false)
        return Promise.resolve('skipped');
    played = true;
    const root = opts.root ?? document.body;
    const reduced = opts.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = new IntroStage(opts.assetsBase, root, opts.labels, 2, opts.fontUrl);
    const manifestP = stage.manifest.catch(() => null);
    const audio = manifestP.then((m) => (m ? new IntroAudio([opts.assetsBase + m.audio.music, opts.assetsBase + m.audio.sfx], m.audio.sfxFirstSound ?? 0) : null));
    let ownCtx = null;
    return new Promise((resolve) => {
        let phase = 'gate';
        let raf = 0;
        let clock = () => 0;
        let au = null;
        let fadeCalled = false;
        // pause (app in the background): the instant reached, and whether the audio clock still drives the intro
        let pausedAt = -1;
        let audioClock = false;
        let ctxRef = null;
        // fingers / buttons still pressed: the intro stays until they are released, then swallows the click that follows
        // (a finger still on the screen when the intro ends must not become a click on a button of the game)
        let down = 0;
        // the RELEASE of the touch is the gesture iOS Safari accepts for sound (not its start): the context created
        // or resumed at the start of the touch is resumed again here, still inside the user's gesture (0.24.2)
        const unlockAudio = () => {
            const c = ctxRef;
            if (!c || c.state === 'running' || c.state === 'closed' || pausedAt >= 0 || (phase !== 'loading' && phase !== 'playing'))
                return;
            c.resume().catch(() => { });
            try {
                const b = c.createBuffer(1, 1, c.sampleRate);
                const s = c.createBufferSource();
                s.buffer = b;
                s.connect(c.destination);
                s.start(0);
            }
            catch { /* ignore */ }
        };
        const onUp = () => { down = Math.max(0, down - 1); unlockAudio(); };
        // keys pressed while the intro is on screen: their release is not for the game either (a button with the
        // keyboard focus is activated when Space is RELEASED: it must not start anything behind or after the intro)
        const held = new Set();
        const onKeyUp = (e) => {
            if (phase === 'over' && !held.has(e.code))
                return;
            held.delete(e.code);
            e.stopImmediatePropagation();
            e.preventDefault();
            if (phase === 'over' && !held.size)
                removeEventListener('keyup', onKeyUp, true);
        };
        const finish = (r, fade = true) => {
            if (phase === 'over' || phase === 'ending')
                return;
            phase = 'ending';
            au?.fadeOut(fade ? 0.15 : 0.02);
            if (!fadeCalled) {
                fadeCalled = true;
                opts.onFadeStart?.();
            }
            const start = performance.now();
            const from = Number(stage.el.style.opacity || 1);
            const step = () => {
                const k = fade ? Math.min(1, (performance.now() - start) / 250) : 1;
                stage.el.style.opacity = String(from * (1 - k));
                if (k < 1 || down > 0) {
                    raf = requestAnimationFrame(step);
                    return;
                }
                cleanup();
                resolve(r);
            };
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(step);
        };
        const cleanup = () => {
            phase = 'over';
            cancelAnimationFrame(raf);
            removeEventListener('pointerdown', onPointer, true);
            removeEventListener('pointerup', onUp, true);
            removeEventListener('pointercancel', onUp, true);
            removeEventListener('touchend', unlockAudio, true);
            // the click of the gesture that ended the intro arrives just after: it is not for the game
            const swallow = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };
            addEventListener('click', swallow, true);
            setTimeout(() => removeEventListener('click', swallow, true), 350);
            removeEventListener('keydown', onKey, true);
            if (!held.size)
                removeEventListener('keyup', onKeyUp, true);
            removeEventListener('beforeinput', onInput, true);
            removeEventListener('paste', onInput, true);
            removeEventListener('resize', onResize);
            document.removeEventListener('visibilitychange', onHidden);
            stage.destroy();
            if (ownCtx)
                setTimeout(() => ownCtx?.close().catch(() => { }), 400);
        };
        const begin = () => {
            // inside the gesture: the audio context must be created or resumed right now (mobile policy)
            let ctx = null;
            try {
                ctx = opts.getAudioContext ? opts.getAudioContext() : null;
                // no shared context (the game is not there yet): the intro makes its own, closed at the end
                if (!ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (AC)
                        ctx = ownCtx = new AC({ latencyHint: 'interactive' });
                }
                if (ctx && ctx.state !== 'running')
                    ctx.resume().catch(() => { });
                // a one-sample silent sound started inside the gesture fully unlocks iOS
                if (ctx) {
                    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
                    const s = ctx.createBufferSource();
                    s.buffer = b;
                    s.connect(ctx.destination);
                    s.start(0);
                }
            }
            catch {
                ctx = null;
            }
            ctxRef = ctx;
            phase = 'loading';
            const timeout = new Promise((r) => setTimeout(() => r(null), opts.loadTimeoutMs ?? 1500));
            Promise.race([stage.prepare().catch(() => null), timeout]).then(async (r) => {
                if (phase !== 'loading')
                    return;
                if (!r) {
                    finish('failed', false);
                    return;
                }
                au = await audio;
                const vol = opts.volumes?.() ?? { music: 1, sfx: 1 };
                const withSound = au ? await au.start(ctx, vol).catch(() => false) : false;
                if (phase !== 'loading') {
                    au?.stop();
                    return;
                }
                if (withSound && au) {
                    const a = au;
                    clock = () => a.now();
                    audioClock = true;
                }
                else {
                    const t0 = performance.now();
                    clock = () => (performance.now() - t0) / 1000;
                }
                phase = 'playing';
                stage.el.classList.add('is-playing');
                if (document.hidden)
                    pause();
                else
                    loop();
            });
        };
        const loop = () => {
            if (phase !== 'playing')
                return;
            const t = Math.max(0, clock());
            stage.renderIntro(t, reduced);
            if (!fadeCalled && t >= TIMELINE.holdEnd) {
                fadeCalled = true;
                opts.onFadeStart?.();
            }
            if (t >= DURATION && down === 0) {
                cleanup();
                resolve('done');
                return;
            }
            raf = requestAnimationFrame(loop);
        };
        /** the app goes to the background: the intro stops where it is (picture, music and effects) */
        const pause = () => {
            if (phase !== 'playing' || pausedAt >= 0)
                return;
            pausedAt = Math.max(0, clock());
            cancelAnimationFrame(raf);
            if (audioClock && ctxRef)
                ctxRef.suspend().catch(() => { });
        };
        /** back in front: it goes on from the same instant; with the sound if the system gives it back, else silently */
        const resume = () => {
            if (phase !== 'playing' || pausedAt < 0)
                return;
            const at = pausedAt;
            const silent = () => {
                au?.stop();
                audioClock = false;
                const t0 = performance.now() - at * 1000;
                clock = () => (performance.now() - t0) / 1000;
            };
            if (audioClock && ctxRef) {
                const c = ctxRef;
                c.resume().catch(() => { });
                // iOS may keep the audio suspended until the next touch: then the picture does not wait for it
                setTimeout(() => {
                    if (phase !== 'playing')
                        return;
                    if (c.state !== 'running')
                        silent();
                    pausedAt = -1;
                    loop();
                }, 250);
                return;
            }
            silent();
            pausedAt = -1;
            loop();
        };
        const onPointer = (e) => {
            // the gesture belongs to the intro: nothing behind it (the game) receives it, not even the other listeners
            // of window (stopImmediatePropagation; the intro listens first when playIntro is called before the game starts)
            e.stopImmediatePropagation();
            e.preventDefault();
            down++;
            // the first touch starts the intro (and allows the sound); after that, touches do nothing: no skipping
            if (phase === 'gate')
                begin();
        };
        const onKey = (e) => {
            // while the intro is on screen, no key reaches the game (e.g. Space would start a run behind it), and no key
            // has its default effect either (e.g. typing into a text field of the game that has the focus below);
            // the browser's own shortcuts (Ctrl / Cmd / Alt + key, F1-F12) keep working
            e.stopImmediatePropagation();
            held.add(e.code);
            const shortcut = e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key);
            if (!shortcut)
                e.preventDefault();
            if (!['Enter', 'Space', 'NumpadEnter'].includes(e.code))
                return;
            e.preventDefault();
            // on a computer, Enter / Space start it like a click; no key skips it
            if (phase === 'gate' && !e.repeat)
                begin();
        };
        // no text is entered into the game behind the intro (pasting, input methods, on-screen keyboards)
        const onInput = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };
        const onResize = () => stage.resize();
        const onHidden = () => { if (document.hidden)
            pause();
        else
            resume(); };
        addEventListener('pointerdown', onPointer, true);
        addEventListener('pointerup', onUp, true);
        addEventListener('pointercancel', onUp, true);
        addEventListener('touchend', unlockAudio, true);
        addEventListener('keydown', onKey, true);
        addEventListener('keyup', onKeyUp, true);
        addEventListener('beforeinput', onInput, true);
        addEventListener('paste', onInput, true);
        addEventListener('resize', onResize);
        document.addEventListener('visibilitychange', onHidden);
        if (opts.gate === false)
            begin();
        else {
            const g0 = performance.now();
            const gateLoop = () => {
                if (phase !== 'gate')
                    return;
                stage.renderGate((performance.now() - g0) / 1000);
                raf = requestAnimationFrame(gateLoop);
            };
            gateLoop();
        }
    });
}
